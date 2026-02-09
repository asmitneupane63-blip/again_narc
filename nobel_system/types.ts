
export enum EntityType {
  PLOT = 'PLOT',
  POND = 'POND'
}

export enum SessionStatus {
  PLANNED = 'PLANNED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED'
}

export enum TaskStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE'
}

export interface User {
  id: string;
  username: string;
  role: 'ADMIN' | 'MANAGER' | 'SUPERVISOR';
  name: string;
}

export interface Party {
  id: string;
  name: string;
  type: 'VENDOR' | 'BUYER' | 'BOTH';
  contact: string;
  address?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'Equipment' | 'Consumable' | 'Seed' | 'Feed' | 'Fertilizer' | 'Medicine' | 'Other';
  quantity: number;
  unit: string;
  minThreshold: number;
  lastRestocked: string;
  location: string;
}

export interface Plot {
  id: string;
  code: string;
  name: string;
  location: string;
  areaBigha: number; 
  areaKattha: number;
  soilType: string;
  irrigationType: string;
  status: 'Idle' | 'Active';
  groupId?: string;
}

export interface Pond {
  id: string;
  code: string;
  name: string;
  location: string;
  areaKattha: number;
  areaSqM: number;
  waterSource: string;
  avgDepth: number;
  status: 'Idle' | 'Stocked';
  groupId?: string;
}

export interface Group {
  id: string;
  name: string;
  type: EntityType;
  assignedIds: string[];
  notes?: string;
}

export interface CropVarietyEntry {
  id: string;
  variety: string;
  cropType: string;
  seedType: string;
  areaCovered: number;
  expectedYield: number;
}

export interface CropSession {
  id: string;
  targetId: string; // Plot or PlotGroup ID
  season: string;
  startDate: string;
  expectedEndDate: string;
  status: SessionStatus;
  varieties: CropVarietyEntry[];
}

export interface StockingEntry {
  id: string;
  species: string;
  variety: string;
  fingerlingSize: string;
  quantityStocked: number;
  initialAvgWeight: number; // grams
  expectedHarvestWeight: number; // grams
}

export interface FishSession {
  id: string;
  targetId: string; // Pond or PondGroup ID
  startDate: string;
  expectedHarvestDate: string;
  expectedFCR: number;
  expectedSurvival: number;
  status: SessionStatus;
  stocking: StockingEntry[];
}

export interface MortalityRecord {
  id: string;
  sessionId: string;
  date: string;
  quantity: number;
  species?: string;
  remarks: string;
}

export interface DiseaseRecord {
  id: string;
  sessionId: string;
  date: string;
  diseaseName: string;
  severity: 'Minor' | 'Moderate' | 'Severe' | 'Critical';
  symptoms: string;
  treatment: string;
  status: 'Active' | 'Controlled' | 'Resolved';
}

export interface FeedRecord {
  id: string;
  sessionId: string;
  date: string;
  feedType: string;
  quantity: number; // kg
  proteinPercent: number;
  inventoryItemId?: string; // Linked item to decrease stock
}

export interface Task {
  id: string;
  sessionId: string;
  targetId: string;
  name: string;
  startDate: string;
  endDate: string;
  completionDate?: string; // Actual completion date
  assignedTo: string;
  status: TaskStatus;
  consumption?: {
    itemId: string;
    quantity: number;
  };
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  salary: number;
  workType: 'Daily' | 'Monthly';
}

export interface Attendance {
  id: string;
  date: string;
  employeeId: string;
  status: 'Present' | 'Absent' | 'Half Day';
}

export interface Expense {
  id: string;
  date: string;
  category: 'Seed' | 'Feed' | 'Fertilizer' | 'Labour' | 'Medicine' | 'Fuel' | 'Other';
  amount: number;
  quantity?: number; 
  unit?: string;     
  location?: string; 
  linkedId?: string; 
  partyId?: string;
  inventoryItemId?: string; // Explicit link to inventory
  remarks: string;
}

export interface Sale {
  id: string;
  date: string;
  type: 'Crop' | 'Fish';
  variety: string;
  quantity: number;
  rate: number;
  total: number;
  buyer: string; 
  partyId?: string;
  sessionId: string;
}
