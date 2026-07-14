/**
 * Cadence helper functions for payment allocation system
 */

/**
 * Add cadence days to a date string
 */
export function addCadenceDays(date: string, cadence: string): string {
  const dateObj = new Date(date);
  const normalized = cadence.toLowerCase().trim();
  
  switch (normalized) {
    case 'weekly':
      dateObj.setDate(dateObj.getDate() + 7);
      break;
    case 'bi-weekly':
    case 'biweekly':
    case 'bi_weekly':
      dateObj.setDate(dateObj.getDate() + 14);
      break;
    case 'monthly':
    default:
      dateObj.setMonth(dateObj.getMonth() + 1);
      break;
  }
  
  return dateObj.toISOString().split('T')[0];
}

/**
 * Get late fee amount based on cadence
 */
export function getLateFeeAmount(cadence: string): number {
  const normalized = cadence.toLowerCase().trim();
  
  switch (normalized) {
    case 'weekly':
      return 10;
    case 'bi-weekly':
    case 'biweekly':
    case 'bi_weekly':
      return 20;
    case 'monthly':
    default:
      return 45;
  }
}

/**
 * Check if a period is late based on due date and grace period
 */
export function isPeriodLate(dueDate: string, graceDays: number = 5): boolean {
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const graceDate = new Date(due);
  graceDate.setDate(graceDate.getDate() + graceDays);
  
  return today > graceDate;
}

/**
 * Calculate days late for a period
 */
export function calculateDaysLate(dueDate: string, graceDays: number = 5): number {
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const graceDate = new Date(due);
  graceDate.setDate(graceDate.getDate() + graceDays);
  
  if (today <= graceDate) return 0;
  
  const diffTime = today.getTime() - graceDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
}

/**
 * Get next due date from current due date and cadence
 */
export function getNextDueDate(currentDueDate: string, cadence: string): string {
  return addCadenceDays(currentDueDate, cadence);
}

/**
 * Generate future due dates based on cadence
 */
export function generateFutureDueDates(startDate: string, cadence: string, count: number): string[] {
  const dates: string[] = [];
  let currentDate = startDate;
  
  for (let i = 0; i < count; i++) {
    currentDate = addCadenceDays(currentDate, cadence);
    dates.push(currentDate);
  }
  
  return dates;
}
