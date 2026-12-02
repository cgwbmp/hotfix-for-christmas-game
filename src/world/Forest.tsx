import { Cabin } from './Cabin';
import { Ground } from './Ground';
import { Hangars } from './Hangars';
import { Pip } from './Pip';
import { Santa } from './Santa';
import { Sleigh } from './Sleigh';
import { Snowall } from './Snowall';
import { SNOW_HEIGHT } from './terrain';
import { Trees } from './Trees';

export function Forest() {
  return (
    <>
      <Ground />
      {/* These all stand on the raised snow, clear of the paths (ADR 0020, tested). */}
      <group position-y={SNOW_HEIGHT}>
        <Trees />
        <Hangars />
        <Cabin />
        <Sleigh />
      </group>
      <Snowall />
      <Santa />
      <Pip />
    </>
  );
}
