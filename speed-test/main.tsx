/**
 * Speed test: how fast GMT runs on this device, measured in the real app (runner.ts), with a
 * result the visitor can send. `speed-test.html`, linked from nowhere but the dev launcher.
 */
import './isolate'; // first: see its header
import '../index.css';
import ReactDOM from 'react-dom/client';
import { SpeedTestPage } from './SpeedTestPage';

ReactDOM.createRoot(document.getElementById('speed-test')!).render(<SpeedTestPage />);
