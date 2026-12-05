import { PetJourney } from './pet-journey/PetJourney';
import { GuestBoundary } from './components/游客入口';

export function App() { return <GuestBoundary><PetJourney /></GuestBoundary>; }
