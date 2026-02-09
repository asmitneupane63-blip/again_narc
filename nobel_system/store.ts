
import { 
  Plot, Pond, Group, CropSession, FishSession, Task, 
  Employee, Attendance, Expense, Sale, FeedRecord,
  SessionStatus, TaskStatus, EntityType
} from './types';

export const mockPlots: Plot[] = [
  { id: 'plot-1', code: 'P01', name: 'Field Alpha', location: 'North Block', areaBigha: 2, areaKattha: 10, soilType: 'Loamy', irrigationType: 'Drip', status: 'Active', groupId: 'g-plots-1' },
  { id: 'plot-2', code: 'P02', name: 'Field Beta', location: 'North Block', areaBigha: 1, areaKattha: 5, soilType: 'Clayey', irrigationType: 'Flood', status: 'Idle', groupId: 'g-plots-1' },
  { id: 'plot-3', code: 'P03', name: 'South Slope', location: 'South Block', areaBigha: 3, areaKattha: 0, soilType: 'Sandy', irrigationType: 'Sprinkler', status: 'Active' },
];

export const mockPonds: Pond[] = [
  { id: 'pond-1', code: 'W01', name: 'Carp Pond 1', location: 'East Block', areaKattha: 15, areaSqM: 500, waterSource: 'Borewell', avgDepth: 1.5, status: 'Stocked', groupId: 'g-ponds-1' },
  { id: 'pond-2', code: 'W02', name: 'Nursery Tank', location: 'West Block', areaKattha: 5, areaSqM: 150, waterSource: 'Canal', avgDepth: 1.0, status: 'Idle', groupId: 'g-ponds-1' },
];

export const mockGroups: Group[] = [
  { id: 'g-plots-1', name: 'Main Grain Cluster', type: EntityType.PLOT, assignedIds: ['plot-1', 'plot-2'] },
  { id: 'g-ponds-1', name: 'Eastern Fish Block', type: EntityType.POND, assignedIds: ['pond-1', 'pond-2'] },
];

export const mockSessions: (CropSession | FishSession)[] = [
  {
    id: 'sess-1',
    targetId: 'plot-1',
    season: 'Kharif',
    startDate: '2024-06-15',
    expectedEndDate: '2024-11-15',
    status: SessionStatus.RUNNING,
    varieties: [
      { id: 'v-1', variety: 'Sabitri', cropType: 'Paddy', seedType: 'Certified', areaCovered: 2.5, expectedYield: 4500 }
    ],
  } as CropSession,
  {
    id: 'sess-2',
    targetId: 'pond-1',
    startDate: '2024-05-10',
    expectedHarvestDate: '2024-12-10',
    expectedFCR: 1.4,
    expectedSurvival: 90,
    status: SessionStatus.RUNNING,
    stocking: [
      { 
        id: 'st-1', 
        species: 'Common Carp', 
        variety: 'Local Improved', 
        fingerlingSize: '3-4 inch', 
        quantityStocked: 5000, 
        initialAvgWeight: 35, 
        expectedHarvestWeight: 750 
      }
    ],
  } as FishSession,
];

export const mockFeedRecords: FeedRecord[] = [
  { id: 'fr-1', sessionId: 'sess-2', date: '2024-08-01', feedType: 'Starter Pellets', quantity: 12.5, proteinPercent: 32 },
  { id: 'fr-2', sessionId: 'sess-2', date: '2024-08-02', feedType: 'Starter Pellets', quantity: 13.0, proteinPercent: 32 },
  { id: 'fr-3', sessionId: 'sess-2', date: '2024-08-03', feedType: 'Starter Pellets', quantity: 13.5, proteinPercent: 32 },
  { id: 'fr-4', sessionId: 'sess-2', date: '2024-08-04', feedType: 'Starter Pellets', quantity: 14.0, proteinPercent: 32 },
  { id: 'fr-5', sessionId: 'sess-2', date: '2024-08-05', feedType: 'Starter Pellets', quantity: 14.5, proteinPercent: 32 },
];

export const mockTasks: Task[] = [
  { id: 't-1', sessionId: 'sess-1', targetId: 'plot-1', name: 'Fertilizer Application', startDate: '2024-08-20', endDate: '2024-08-22', assignedTo: 'emp-1', status: TaskStatus.PENDING },
  { id: 't-2', sessionId: 'sess-1', targetId: 'plot-1', name: 'Water Check', startDate: '2024-08-01', endDate: '2024-08-01', assignedTo: 'emp-2', status: TaskStatus.COMPLETED },
  { id: 't-3', sessionId: 'sess-2', targetId: 'pond-1', name: 'PH Monitoring', startDate: '2024-08-15', endDate: '2024-08-15', assignedTo: 'emp-3', status: TaskStatus.OVERDUE },
];

export const mockEmployees: Employee[] = [
  { id: 'emp-1', name: 'Ram Bahadur Thapa', role: 'Field Supervisor', salary: 28000, workType: 'Monthly' },
  { id: 'emp-2', name: 'Sita Kumari Rai', role: 'Technician', salary: 22000, workType: 'Monthly' },
  { id: 'emp-3', name: 'Krishna BK', role: 'Labour', salary: 900, workType: 'Daily' },
  { id: 'emp-4', name: 'Maya Tamang', role: 'Labour', salary: 850, workType: 'Daily' },
];

export const mockAttendance: Attendance[] = [
  { id: 'att-1', date: '2024-08-05', employeeId: 'emp-1', status: 'Present' },
  { id: 'att-2', date: '2024-08-05', employeeId: 'emp-2', status: 'Present' },
  { id: 'att-3', date: '2024-08-05', employeeId: 'emp-3', status: 'Half Day' },
  { id: 'att-4', date: '2024-08-05', employeeId: 'emp-4', status: 'Absent' },
];

export const mockExpenses: Expense[] = [
  { id: 'ex-1', date: '2024-06-20', category: 'Seed', amount: 12500, linkedId: 'sess-1', remarks: 'Bulk seeds purchase' },
  { id: 'ex-2', date: '2024-07-15', category: 'Feed', amount: 32000, linkedId: 'sess-2', remarks: 'Fish Pellets (50 bags)' },
];

export const mockSales: Sale[] = [
  { id: 's-1', date: '2024-03-10', type: 'Fish', variety: 'Carp', quantity: 1200, rate: 310, total: 372000, buyer: 'Wholesale Market', sessionId: 'prev-sess-99' },
];
