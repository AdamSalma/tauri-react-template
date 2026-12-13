import { UpdateBanner } from './features/updater/UpdateBanner';
import { Landing } from './features/landing/Landing';
import { NativeEvents } from './services/NativeEvents';
import { Updater } from './services/Updater';

/** Root view. The services render nothing; they run startup work alongside the UI. */
export function App() {
  return (
    <>
      <Updater />
      <NativeEvents />
      <UpdateBanner />
      <Landing />
    </>
  );
}
