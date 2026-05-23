import { Grid } from '@react-three/drei';

export function ViewportGrid({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <Grid args={[8, 8]} cellColor="#345a62" sectionColor="#8bffea" fadeDistance={8} position={[0, 0, 0]} />;
}
