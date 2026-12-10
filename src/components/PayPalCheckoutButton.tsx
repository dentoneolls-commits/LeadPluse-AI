import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import { initFirebaseServices, handleFirestoreError, OperationType } from '../firebase';
import { getPayPalCheckoutAmount, PRO_PRICE_USD } from '../utils/currency';
import type { UserProfile } from '../types';

export const PAYPAL_LIVE_CLIENT_ID =
  import.meta.env.VITE_PAYPAL_CLIENT_ID ||
  'BAAdigt4bbp-Pp8kCMnm0QRhv8r2mDsYYKutt5IceM2Pw8eqRIy4KaWDlaOsvGLIbOdlYNzvYB5zhuNTng';

interface PayPalButtonsInstance {
  isEligible?: () => boolean;
  render: (container: HTMLElement) => Promise<void>;
  close?: () => Promise<void>;
}

interface PayPalCaptureDetails {
  id?: string;
  status?: string;
  payer?: { email_address?: string };
  purchase_units?: Array<{
    amount?: { currency_code?: string; value?: string };
  }>;
}

interface PayPalNamespace {
  FUNDING?: {
    PAYPAL: string;
    CARD: string;
  };
  Buttons: (options: {
    fundingSource?: string;
    style?: Record<string, string | number | boolean>;
    createOrder: (
      data: unknown,
      actions: {
        order: {
          create: (payload: unknown) => Promise<string>;
        };
      }
    ) => Promise<string>;
    onApprove: (
      data: { orderID: string },
      actions: {
        order: {
          capture: () => Promise<PayPalCaptureDetails>;
        };
      }
    ) => Promise<void>;
    onError?: (err: unknown) => void;
    onCancel?: () => void;
  }) => PayPalButtonsInstance;
}

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

interface PayPalCheckoutButtonProps {
  userProfile: UserProfile;
  currencyCode: string;
  onSuccess?: () => void;
}

function loadPayPalSdk(clientId: string, currency: string): Promise<PayPalNamespace> {
  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-leadpulse-paypal-sdk="true"]'
    );

    if (
      existingScript &&
      existingScript.dataset.currency === currency &&
      existingScript.dataset.clientId === clientId &&
      window.paypal
    ) {
      resolve(window.paypal);
      return;
    }

    if (existingScript) {
      existingScript.remove();
      delete window.paypal;
    }

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      clientId
    )}&currency=${encodeURIComponent(
      currency
    )}&intent=capture&components=buttons,funding-eligibility&enable-funding=card&disable-funding=paylater,venmo`;
    script.async = true;
    script.dataset.leadpulsePaypalSdk = 'true';
    script.dataset.currency = currency;
    script.dataset.clientId = clientId;

    script.onload = () => {
      if (window.paypal) {
        resolve(window.paypal);
      } else {
        reject(new Error('PayPal SDK loaded without window.paypal.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Failed to load PayPal Live Checkout SDK.'));
    };
    document.head.appendChild(script);
  });
}

export const PayPalCheckoutButton: React.FC<PayPalCheckoutButtonProps> = ({
  userProfile,
  currencyCode,
  onSuccess,
}) => {
  const paypalContainerRef = useRef<HTMLDivElement | null>(null);
  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const userProfileRef = useRef(userProfile);
  const onSuccessRef = useRef(onSuccess);
  userProfileRef.current = userProfile;
  onSuccessRef.current = onSuccess;

  const [configState, setConfigState] = useState<{
    ready: boolean;
    clientId: string;
    serverVerificationEnabled: boolean;
  }>({
    ready: false,
    clientId: PAYPAL_LIVE_CLIENT_ID,
    serverVerificationEnabled: false,
  });

  const [loadingSdk, setLoadingSdk] = useState(true);
  const [processingCapture, setProcessingCapture] = useState(false);
  const [cardEligible, setCardEligible] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const checkout = getPayPalCheckoutAmount(currencyCode);

  useEffect(() => {
    let active = true;
    fetch('/api/paypal/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (!active) return;
        setConfigState({
          ready: true,
          clientId: cfg?.clientId || PAYPAL_LIVE_CLIENT_ID,
          serverVerificationEnabled: Boolean(cfg?.serverVerificationEnabled),
        });
      })
      .catch(() => {
        if (!active) return;
        setConfigState({
          ready: true,
          clientId: PAYPAL_LIVE_CLIENT_ID,
          serverVerificationEnabled: false,
        });
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!configState.ready) return;

    let cancelled = false;
    const mountedInstances: PayPalButtonsInstance[] = [];

    const createOrderHandler = async (
      _data: unknown,
      actions: { order: { create: (payload: unknown) => Promise<string> } }
    ) => {
      setError('');
      if (configState.serverVerificationEnabled) {
        const resp = await fetch('/api/paypal/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currency: checkout.currency }),
        });
        const json = await resp.json();
        if (resp.ok && json.id) {
          return json.id;
        }
      }

      return actions.order.create({
        intent: 'CAPTURE',
        purchase_units: [
          {
            description: 'LeadPulse AI Pro Plan (30-Day Subscription)',
            amount: {
              currency_code: checkout.currency,
              value: checkout.value,
            },
          },
        ],
      });
    };

    const onApproveHandler = async (
      data: { orderID: string },
      actions: { order: { capture: () => Promise<PayPalCaptureDetails> } }
    ) => {
      setProcessingCapture(true);
      setError('');
      try {
        let captureResult: PayPalCaptureDetails;

        if (configState.serverVerificationEnabled) {
          const resp = await fetch('/api/paypal/capture-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderID: data.orderID }),
          });
          const json = await resp.json();
          if (resp.ok && json.capture) {
            captureResult = json.capture;
          } else {
            captureResult = await actions.order.capture();
          }
        } else {
          captureResult = await actions.order.capture();
        }

        if (captureResult.status !== 'COMPLETED') {
          throw new Error(
            `PayPal payment status is "${captureResult.status || 'incomplete'}".`
          );
        }

        const { db } = initFirebaseServices();
        if (!db) {
          throw new Error('Firebase Firestore is not connected.');
        }

        const profile = userProfileRef.current;
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const capturedUnit = captureResult.purchase_units?.[0]?.amount;

        try {
          await addDoc(collection(db, 'payments'), {
            uid: profile.uid,
            userEmail: profile.email,
            appName: 'LeadPulse AI',
            provider: 'paypal',
            paypalOrderId: captureResult.id || data.orderID,
            payerEmail: captureResult.payer?.email_address || profile.email,
            amount: Number(capturedUnit?.value || checkout.numericAmount),
            currency: capturedUnit?.currency_code || checkout.currency,
            amountUSD: PRO_PRICE_USD,
            status: 'completed',
            createdAt: now.toISOString(),
          });

          await updateDoc(doc(db, 'users', profile.uid), {
            subscription_status: 'active',
            subscription_expires_at: expiresAt.toISOString(),
            credits_remaining: 1000,
            trial_blocked_reason: null,
          });
        } catch (fsErr) {
          throw handleFirestoreError(fsErr, OperationType.WRITE, 'payments');
        }

        setSuccessMsg(
          'Payment confirmed! Your LeadPulse Pro Plan is now unlocked for 30 days.'
        );
        if (onSuccessRef.current) onSuccessRef.current();
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Failed to finalize PayPal payment.'
        );
      } finally {
        setProcessingCapture(false);
      }
    };

    async function mountButtons() {
      setLoadingSdk(true);
      setError('');
      try {
        const paypal = await loadPayPalSdk(configState.clientId, checkout.currency);
        if (cancelled) return;

        if (paypalContainerRef.current) paypalContainerRef.current.innerHTML = '';
        if (cardContainerRef.current) cardContainerRef.current.innerHTML = '';

        const hasFundingConstants = Boolean(paypal.FUNDING?.PAYPAL && paypal.FUNDING?.CARD);

        if (hasFundingConstants && paypal.FUNDING) {
          // 1. Standard PayPal button
          if (paypalContainerRef.current) {
            const ppBtn = paypal.Buttons({
              fundingSource: paypal.FUNDING.PAYPAL,
              style: {
                color: 'blue',
                shape: 'rect',
                label: 'paypal',
                height: 45,
              },
              createOrder: createOrderHandler,
              onApprove: onApproveHandler,
              onCancel: () => setError('PayPal checkout was canceled before completion.'),
              onError: (err) => {
                console.error('PayPal Checkout Error:', err);
                setError('PayPal checkout encountered an error. Please try again.');
              },
            });
            if (!ppBtn.isEligible || ppBtn.isEligible()) {
              mountedInstances.push(ppBtn);
              await ppBtn.render(paypalContainerRef.current);
            }
          }

          // 2. Debit or Credit Card guest checkout button
          if (!cancelled && cardContainerRef.current) {
            try {
              const cardBtn = paypal.Buttons({
                fundingSource: paypal.FUNDING.CARD,
                style: {
                  color: 'black',
                  shape: 'rect',
                  height: 45,
                },
                createOrder: createOrderHandler,
                onApprove: onApproveHandler,
                onCancel: () => setError('Card checkout was canceled before completion.'),
                onError: (err) => {
                  console.error('PayPal Card Checkout Error:', err);
                  setError('Card checkout encountered an error. Please verify card details and try again.');
                },
              });

              if (!cardBtn.isEligible || cardBtn.isEligible()) {
                setCardEligible(true);
                mountedInstances.push(cardBtn);
                await cardBtn.render(cardContainerRef.current);
              } else {
                setCardEligible(false);
              }
            } catch (cardErr) {
              console.warn('Standalone Debit/Credit Card button unavailable:', cardErr);
              setCardEligible(false);
            }
          }
        } else if (paypalContainerRef.current) {
          // Fallback: unified vertical layout renders PayPal + Debit/Credit Card automatically
          const stackBtn = paypal.Buttons({
            style: {
              layout: 'vertical',
              color: 'blue',
              shape: 'rect',
              label: 'paypal',
              height: 45,
            },
            createOrder: createOrderHandler,
            onApprove: onApproveHandler,
            onCancel: () => setError('Checkout was canceled before completion.'),
            onError: (err) => {
              console.error('PayPal Checkout Error:', err);
              setError('PayPal checkout encountered an error. Please try again.');
            },
          });
          mountedInstances.push(stackBtn);
          await stackBtn.render(paypalContainerRef.current);
          setCardEligible(false);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load PayPal checkout.');
        }
      } finally {
        if (!cancelled) setLoadingSdk(false);
      }
    }

    mountButtons();

    return () => {
      cancelled = true;
      for (const inst of mountedInstances) {
        if (inst.close) {
          inst.close().catch(() => {});
        }
      }
    };
  }, [
    configState.ready,
    configState.clientId,
    configState.serverVerificationEnabled,
    checkout.currency,
    checkout.value,
    checkout.numericAmount,
  ]);

  return (
    <div className="space-y-3">
      {checkout.convertedFromDisplay && (
        <p className="text-xs text-slate-600">
          PayPal processes this plan in <strong>USD (${PRO_PRICE_USD}.00)</strong> for {currencyCode} display mode.
        </p>
      )}

      {processingCapture && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs font-semibold text-blue-900">
          Confirming payment and unlocking Pro Plan...
        </div>
      )}

      <div className="relative min-h-[104px]">
        {loadingSdk && (
          <div className="absolute inset-0 z-10 bg-white space-y-2.5">
            <div className="h-[46px] rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs font-medium text-slate-500">
              Loading PayPal &amp; Debit/Credit Card Checkout...
            </div>
            <div className="h-[46px] rounded-xl bg-slate-100 animate-pulse" />
          </div>
        )}

        <div className="space-y-2.5">
          <div ref={paypalContainerRef} className="w-full min-h-[46px]" />
          <div
            ref={cardContainerRef}
            className={cardEligible ? 'w-full min-h-[46px]' : 'hidden'}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          {successMsg}
        </div>
      )}
    </div>
  );
};
