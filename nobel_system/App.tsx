
import React, { useState } from 'react';
import { FarmProvider, useFarm } from './context/FarmContext';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Sessions from './components/Sessions';
import TaskBoard from './components/TaskBoard';
import HRManagement from './components/HRManagement';
import FarmManagement from './components/FarmManagement';
import FishManagement from './components/FishManagement';
import InventoryManagement from './components/InventoryManagement';
import FinanceLedger from './components/FinanceLedger';
import Login from './components/Login';

const AppContent: React.FC = () => {
  const { currentUser } = useFarm();
  const [activeTab, setActiveTab] = useState('dashboard');

  if (!currentUser) {
    return <Login />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'farm-mgmt': return <FarmManagement />;
      case 'fish-mgmt': return <FishManagement />;
      case 'inventory': return <InventoryManagement />;
      case 'sessions': return <Sessions />;
      case 'tasks': return <TaskBoard />;
      case 'hr': return <HRManagement />;
      case 'finance': return <FinanceLedger />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <FarmProvider>
      <AppContent />
    </FarmProvider>
  );
};

export default App;
