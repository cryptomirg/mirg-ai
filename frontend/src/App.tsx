import CursorStyleInterface from './components/CursorStyleInterface';
import { AuthProvider } from './contexts/AuthContext';

function App() {
  return (
    <AuthProvider>
      <div className="h-screen overflow-hidden">
        <CursorStyleInterface />
      </div>
    </AuthProvider>
  );
}

export default App;

