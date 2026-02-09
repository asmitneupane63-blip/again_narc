
import { FishSession, FeedRecord, Expense, Sale, CropSession, MortalityRecord } from '../types';

export const calculateTotalFeed = (sessionID: string, feedRecords: FeedRecord[]) => {
  return feedRecords
    .filter(r => r.sessionId === sessionID)
    .reduce((sum, r) => sum + r.quantity, 0);
};

export const calculateTotalMortality = (sessionID: string, mortalityRecords: MortalityRecord[]) => {
  return mortalityRecords
    .filter(r => r.sessionId === sessionID)
    .reduce((sum, r) => sum + r.quantity, 0);
};

export const estimateCurrentBiomass = (session: FishSession, feedRecords: FeedRecord[], mortalityRecords: MortalityRecord[] = []) => {
  const totalFeed = calculateTotalFeed(session.id, feedRecords);
  const totalMortality = calculateTotalMortality(session.id, mortalityRecords);
  
  const initialStockQuantity = session.stocking.reduce((sum, s) => sum + s.quantityStocked, 0);
  const initialBiomass = session.stocking.reduce((sum, s) => {
    return sum + (s.quantityStocked * s.initialAvgWeight) / 1000;
  }, 0);

  // Biological gain estimate
  const weightGain = totalFeed / session.expectedFCR;
  
  // Theoretical total biomass if no fish died
  const theoreticalBiomass = initialBiomass + weightGain;
  
  // Adjusted for surviving count
  const survivingCount = Math.max(0, initialStockQuantity - totalMortality);
  if (initialStockQuantity === 0) return 0;
  
  // Pro-rata biomass based on survival (simple model)
  return (theoreticalBiomass / initialStockQuantity) * survivingCount;
};

export const calculateActualFCR = (totalFeed: number, initialWeight: number, currentWeight: number, quantity: number) => {
  const weightGain = (currentWeight * quantity - initialWeight * quantity) / 1000;
  if (weightGain <= 0) return 0;
  return totalFeed / weightGain;
};

export const calculateEntityExpenses = (
  entityId: string, 
  expenses: Expense[], 
  sessions: (CropSession | FishSession)[]
) => {
  const associatedSessionIds = sessions
    .filter(s => s.targetId === entityId)
    .map(s => s.id);
    
  return expenses
    .filter(e => e.linkedId === entityId || (e.linkedId && associatedSessionIds.includes(e.linkedId)))
    .reduce((sum, e) => sum + e.amount, 0);
};

export const calculateEntitySales = (
  entityId: string, 
  sales: Sale[], 
  sessions: (CropSession | FishSession)[]
) => {
  const associatedSessionIds = sessions
    .filter(s => s.targetId === entityId)
    .map(s => s.id);
    
  return sales
    .filter(s => s.sessionId === entityId || associatedSessionIds.includes(s.sessionId))
    .reduce((sum, s) => sum + s.total, 0);
};

export interface Transaction {
  id: string;
  date: string;
  type: 'DEBIT' | 'CREDIT';
  category: string;
  amount: number;
  remarks: string;
  referenceId: string;
}

export const getAccountTransactions = (
  entityId: string,
  expenses: Expense[],
  sales: Sale[],
  sessions: (CropSession | FishSession)[]
): Transaction[] => {
  const associatedSessionIds = sessions
    .filter(s => s.targetId === entityId)
    .map(s => s.id);

  const entityExpenses = expenses.filter(e => e.linkedId === entityId || (e.linkedId && associatedSessionIds.includes(e.linkedId)));
  const entitySales = sales.filter(s => s.sessionId === entityId || associatedSessionIds.includes(s.sessionId));

  const transactions: Transaction[] = [
    ...entityExpenses.map(e => ({
      id: e.id,
      date: e.date,
      type: 'DEBIT' as const,
      category: e.category,
      amount: e.amount,
      remarks: e.remarks,
      referenceId: e.linkedId || 'N/A'
    })),
    ...entitySales.map(s => ({
      id: s.id,
      date: s.date,
      type: 'CREDIT' as const,
      category: s.type,
      amount: s.total,
      remarks: `Sale to ${s.buyer} (${s.quantity} units)`,
      referenceId: s.sessionId
    }))
  ];

  return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};
