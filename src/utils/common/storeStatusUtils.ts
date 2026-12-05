/**
 * Shared utilities for store ownership and subscription/payment state checks.
 * Aligned with Dealzhub-web's storeStatusUtils.js so Web and Mobile evaluate
 * store access and subscription status identically.
 */

export const isStoreOwnerUser = (store: any, user: any): boolean => {
  if (!store || !user) return false;

  const candidateIds = [
    user?.user?.id,
    user?.uid,
    user?.id,
  ].filter(Boolean);

  if (store.userId && candidateIds.includes(store.userId)) {
    return true;
  }

  const storeEmail = typeof store.email === 'string' ? store.email.trim().toLowerCase() : '';
  const candidateEmails = [
    user?.user?.email,
    user?.email,
  ]
    .filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
    .map(e => e.trim().toLowerCase());

  if (storeEmail && candidateEmails.includes(storeEmail)) {
    return true;
  }

  return false;
};

export const parseFirestoreDate = (value: any): Date | null => {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    return value.toDate();
  }
  if (typeof value?.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  if (typeof value?._seconds === 'number') {
    return new Date(value._seconds * 1000);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export interface StoreSubscriptionState {
  vendorStatus: string;
  paymentStatus: string;
  isApprovedOrPrivate: boolean;
  isPendingStatus: boolean;
  isPaid: boolean;
  isPaymentPending: boolean;
  subscriptionEndDate: Date | null;
  isExpired: boolean;
  isActive: boolean;
  canManageProducts: boolean;
}

export const getStoreSubscriptionState = (store: any): StoreSubscriptionState => {
  if (!store) {
    return {
      vendorStatus: 'pending',
      paymentStatus: '',
      isApprovedOrPrivate: false,
      isPendingStatus: true,
      isPaid: false,
      isPaymentPending: false,
      subscriptionEndDate: null,
      isExpired: false,
      isActive: false,
      canManageProducts: false,
    };
  }

  const vendorStatus = (store.vendorStatus || 'pending').toString().trim().toLowerCase();
  const paymentStatus = (store.paymentStatus || '').toString().trim().toLowerCase();

  const isApprovedOrPrivate = vendorStatus === 'approved' || vendorStatus === 'private';
  const isPendingStatus = vendorStatus === 'pending';
  const isPaid = paymentStatus === 'paid';

  const isUnpaidState = ['pending', 'failed', 'refunded', 'unpaid'].includes(paymentStatus);
  const isPaymentPending = isUnpaidState || (isPendingStatus && !isPaid);

  const subscriptionEndDate = parseFirestoreDate(store.subscriptionEndDate);
  const isExpired = subscriptionEndDate ? new Date() > subscriptionEndDate : false;

  const isActive = !isPaymentPending && !isExpired && (isPaid || isApprovedOrPrivate);
  const canManageProducts = isApprovedOrPrivate && !isPaymentPending && !isExpired;

  return {
    vendorStatus,
    paymentStatus,
    isApprovedOrPrivate,
    isPendingStatus,
    isPaid,
    isPaymentPending,
    subscriptionEndDate,
    isExpired,
    isActive,
    canManageProducts,
  };
};
