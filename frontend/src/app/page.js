import { WebAppProvider } from '@/context/WebAppContext';
import { WebWorkspace } from '@/components/WebWorkspace';

export default function HomePage() {
  return (
    <WebAppProvider>
      <WebWorkspace />
    </WebAppProvider>
  );
}
