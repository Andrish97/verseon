import {useEffect, useState} from 'react';
import {deviceProfile, guardState, readEnv, sheetLayout, type DeviceProfile, type GuardRule, type GuardState} from './device';
import {editable, installKeyboard} from './keyboard';

/** Profil urządzenia odświeżany przy zmianie rozmiaru, obrocie i powiększeniu. */
export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState(() => deviceProfile(readEnv()));
  useEffect(() => {
    // Klawiatura zamyka się później niż pole traci fokus (Familijna, page-boot.js).
    const closeMs = 1000;
    let frame = 0, timer = 0, blurAt = -Infinity;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => {
      const env = readEnv();
      if (Date.now() - blurAt < closeMs) env.editableFocused = true;
      setProfile(deviceProfile(env));
    }); };
    const blur = (event: FocusEvent) => {
      if (!editable(event.target as Element | null)) return;
      blurAt = Date.now();
      window.clearTimeout(timer);
      timer = window.setTimeout(update, closeMs);
      update();
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', blur);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', blur);
    };
  }, []);
  return profile;
}

/** Atrybuty <html> czytane przez style: data-device, data-input, data-compact, data-sheet, data-keyboard. */
export function useDeviceAttributes(): DeviceProfile {
  const p = useDeviceProfile();
  useEffect(installKeyboard, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.device = p.formFactor;
    root.dataset.input = p.touch ? 'touch' : 'pointer';
    root.toggleAttribute('data-compact', p.formFactor === 'phone' || p.viewportWidth <= 600);
    root.toggleAttribute('data-sheet', sheetLayout(p));
  }, [p]);
  return p;
}

export function useGuardState(rule?: GuardRule): GuardState {
  return guardState(useDeviceProfile(), rule);
}
