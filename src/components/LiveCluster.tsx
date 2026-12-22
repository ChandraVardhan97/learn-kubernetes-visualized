import { useEffect, useRef, useState } from 'react';

type Slot = { name: string; state: 'Ready' | 'Starting' | 'Deleted' } | null;

const wanted = 3;
const newNames = ['web-k2m', 'web-q8x', 'web-t5d', 'web-n7c', 'web-w3j', 'web-h9r'];
const running: Slot[] = [{ name: 'web-b4f', state: 'Ready' }, { name: 'web-g6p', state: 'Ready' }, { name: 'web-z1v', state: 'Ready' }, null];

/** Three Pods on two nodes. Deleting one shows the ReplicaSet and the Service react. */
export default function LiveCluster() {
  const [slots, setSlots] = useState(running);
  const [message, setMessage] = useState('Three Pods wanted, three running. Click any Pod to delete it.');
  const [hydrated, setHydrated] = useState(false);
  const created = useRef(0);
  const timers = useRef<number[]>([]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const ready = slots.filter(slot => slot?.state === 'Ready').length;
  const busy = ready < wanted;

  useEffect(() => {
    setHydrated(true);
    return () => timers.current.forEach(clearTimeout);
  }, []);

  function put(index: number, slot: Slot) {
    setSlots(current => current.map((old, position) => position === index ? slot : old));
  }

  function remove(index: number) {
    const pod = slots[index];
    if (busy || !pod) return;
    const free = slots.indexOf(null);
    const name = newNames[created.current++ % newNames.length];

    put(index, { name: pod.name, state: 'Deleted' });
    setMessage(`${pod.name} is gone. The ReplicaSet wants three Pods and counts two.`);
    timers.current = [
      window.setTimeout(() => {
        put(free, { name, state: 'Starting' });
        setMessage(`It creates ${name}. This is a new Pod with a new name, not the old one restarted.`);
      }, 1600),
      window.setTimeout(() => {
        // The old Pod's button is about to go, so keyboard users continue from the new one.
        if (document.activeElement === buttons.current[index]) buttons.current[free]?.focus();
        put(free, { name, state: 'Ready' });
        put(index, null);
        setMessage(`${name} is ready, so the Service starts sending it traffic. Three wanted, three running.`);
      }, 3800),
    ];
  }

  return (
    <div className="live-cluster" data-ui>
      <p className="live-service"><span><strong>Service</strong> web</span><span>Sending traffic to <strong>{ready}</strong> of {wanted} Pods</span></p>
      <div className="live-nodes">
        {['worker-1', 'worker-2'].map((node, position) => (
          <div className="live-node" key={node}>
            <div className="live-slots">
              {slots.slice(position * 2, position * 2 + 2).map((slot, offset) => {
                const index = position * 2 + offset;
                return (
                  <div className="live-slot" key={index} data-state={slot?.state ?? 'Empty'}>
                    {slot && (
                      <button
                        type="button"
                        ref={element => { buttons.current[index] = element; }}
                        disabled={!hydrated}
                        aria-disabled={busy || undefined}
                        aria-label={slot.state === 'Ready' ? `Delete Pod ${slot.name}` : `Pod ${slot.name}: ${slot.state}`}
                        onClick={() => remove(index)}
                      >
                        <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="8" /><path d="M12 15h24M12 24h24M12 33h15" /></svg>
                        <span><strong>{slot.name}</strong><br />{slot.state}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <p><strong>Node</strong> {node}</p>
          </div>
        ))}
      </div>
      <p className="live-message" role="status">{message}</p>
      <p className="live-note">A simplified model. In a real cluster these steps overlap and take their own time.</p>
    </div>
  );
}
