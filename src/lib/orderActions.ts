/**
 * Order action eligibility and display logic
 * Determines which actions are valid for a given order state
 */

export type OrderActionType = 'view' | 'track' | 'invoice' | 'buyAgain' | 'cancel' | 'return' | 'help';

export interface OrderAction {
  type: OrderActionType;
  label: string;
  variant: 'primary' | 'secondary' | 'danger' | 'success';
  enabled: boolean;
  tooltip?: string;
}

/**
 * Get available actions for an order based on its current state
 */
export function getAvailableOrderActions(
  orderStatus: string,
  paymentStatus: string,
  hasInvoice: boolean
): OrderAction[] {
  const actions: OrderAction[] = [];

  // View order details - always available
  actions.push({
    type: 'view',
    label: 'View order',
    variant: 'primary',
    enabled: true,
  });

  // Track order - available for shipped, delivered, return_requested
  if (['shipped', 'delivered', 'return_requested'].includes(orderStatus)) {
    actions.push({
      type: 'track',
      label: 'Track order',
      variant: 'secondary',
      enabled: true,
    });
  }

  // Download invoice - available if invoice exists and order is paid/invoiced/packed/shipped/delivered
  if (
    hasInvoice &&
    ['paid', 'invoiced', 'packed', 'shipped', 'delivered', 'return_requested'].includes(orderStatus)
  ) {
    actions.push({
      type: 'invoice',
      label: 'Download invoice',
      variant: 'secondary',
      enabled: true,
    });
  }

  // Buy again - available for delivered orders (and older paid/shipped if relevant)
  if (['delivered', 'shipped', 'packed'].includes(orderStatus)) {
    actions.push({
      type: 'buyAgain',
      label: 'Buy again',
      variant: 'secondary',
      enabled: true,
    });
  }

  // Cancel order - available only for pending_payment and paid orders
  if (['pending_payment', 'paid'].includes(orderStatus)) {
    actions.push({
      type: 'cancel',
      label: 'Cancel order',
      variant: 'danger',
      enabled: true,
      tooltip: 'Cancel this order and request a refund',
    });
  }

  // Request return - available for shipped, delivered, invoiced
  if (['shipped', 'delivered', 'invoiced'].includes(orderStatus)) {
    actions.push({
      type: 'return',
      label: 'Request return',
      variant: 'secondary',
      enabled: true,
      tooltip: '7-day return policy',
    });
  }

  // Help - always available
  actions.push({
    type: 'help',
    label: 'Get help',
    variant: 'secondary',
    enabled: true,
  });

  return actions;
}

/**
 * Get a human-readable explanation of why an action is not available
 */
export function getActionDisabledReason(
  actionType: OrderActionType,
  orderStatus: string
): string {
  const reasons: Record<OrderActionType, string> = {
    view: 'Order cannot be viewed',
    track: `Tracking not available for orders in "${orderStatus}" status`,
    invoice: 'No invoice issued for this order yet',
    buyAgain: `Cannot reorder items from orders in "${orderStatus}" status`,
    cancel: `Orders in "${orderStatus}" status cannot be cancelled`,
    return: `Returns cannot be requested for orders in "${orderStatus}" status`,
    help: 'Support is unavailable',
  };
  return reasons[actionType] || 'This action is not available';
}

/**
 * Check if order is cancellable
 */
export function isOrderCancellable(orderStatus: string): boolean {
  return ['pending_payment', 'paid'].includes(orderStatus);
}

/**
 * Check if order can have a return requested
 */
export function canRequestReturn(orderStatus: string): boolean {
  return ['shipped', 'delivered', 'invoiced'].includes(orderStatus);
}

/**
 * Check if order items can be repurchased
 */
export function canBuyAgain(orderStatus: string): boolean {
  return ['delivered', 'shipped', 'packed'].includes(orderStatus);
}
