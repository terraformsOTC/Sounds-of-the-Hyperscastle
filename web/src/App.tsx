import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { getParcelProfile, type ParcelProfileResult } from '@core/onchain/getParcelProfile.js';
import { ParcelAudioEngine } from './audio/engine.js';

function App() {
  const [tokenInput, setTokenInput] = useState('1');
  const [profile, setProfile] = useState<ParcelProfileResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (token: string) => {
    const trimmed = token.trim();
    if (!trimmed) {
      setError('Enter a token id between 1 and 9999.');
      return;
    }

    if (!/^\d+$/.test(trimmed)) {
      setError('Token ids must be numeric.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const nextProfile = await getParcelProfile(BigInt(trimmed));
      setProfile(nextProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load parcel.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile('1');
  }, [fetchProfile]);

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <h1>Terraforms Composer</h1>
          <p>Explore any parcel, preview its SVG, and inspect the deterministic audio profile generated from its zone, biome, and chroma.</p>
        </div>
        <form
          className="token-form"
          onSubmit={(event) => {
            event.preventDefault();
            fetchProfile(tokenInput);
          }}
        >
          <label htmlFor="token-input">Token</label>
          <input
            id="token-input"
            type="text"
            inputMode="numeric"
            pattern="\d*"
            value={tokenInput}
            onChange={(event) => setTokenInput(event.target.value)}
            placeholder="1234"
          />
          <button type="submit">{loading ? 'Loading' : 'View'}</button>
        </form>
      </header>

      <section className="main-grid">
        <div className="panel">
          <h2>Parcel</h2>
          {profile ? <ParcelPreview profile={profile} /> : <div className="status">Enter a token to load its parcel.</div>}
        </div>

        <div className="panel">
          <h2>Audio Blueprint</h2>
          {profile ? <AudioProfile profile={profile} /> : <div className="status">Audio parameters appear once a parcel loads.</div>}
        </div>
      </section>

      {error && <div className="status error">{error}</div>}
    </div>
  );
}

function ParcelPreview({ profile }: { profile: ParcelProfileResult }) {
  const { metadata, traits } = profile;
  const hasAnimation = Boolean(metadata.animation_url);
  const imageSrc = metadata.image ?? '';

  return (
    <div>
      <div className="preview">
        {hasAnimation ? (
          <iframe
            src={metadata.animation_url}
            title={metadata.name}
            sandbox="allow-scripts allow-same-origin"
            style={{ width: '100%', height: '100%', border: 'none', minHeight: '400px' }}
          />
        ) : imageSrc ? (
          <img src={imageSrc} alt={metadata.name} />
        ) : (
          <span>No preview available</span>
        )}
      </div>

      <div className="metadata">
        <strong>{metadata.name ?? `Token #${profile.tokenId.toString()}`}</strong>
        <span>{metadata.description}</span>
      </div>

      <div className="trait-grid">
        <Trait label="Zone" value={traits.zone} />
        <Trait label="Biome" value={traits.biome} />
        <Trait label="Chroma" value={traits.chroma} />
        <Trait label="Resource" value={traits.resourceName} />
      </div>

      <div className="attributes">
        <h3>Attributes</h3>
        <ul>
          {traits.attributes.length === 0 && <li>None found.</li>}
          {traits.attributes.map((attr) => (
            <li key={`${attr.trait_type}-${attr.value}`}>
              <span>{attr.trait_type}</span>
              <strong>{String(attr.value)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function AudioProfile({ profile }: { profile: ParcelProfileResult }) {
  const { audio, animationParams } = profile;
  const [isPlaying, setIsPlaying] = useState(false);
  const engineRef = useRef<ParcelAudioEngine | null>(null);

  useEffect(() => {
    // Create new engine when profile changes, passing animation params for sync
    engineRef.current = new ParcelAudioEngine(audio, profile.tokenId, animationParams);

    return () => {
      // Cleanup on unmount or profile change
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
      setIsPlaying(false);
    };
  }, [audio, profile.tokenId, animationParams]);

  const handlePlay = async () => {
    if (!engineRef.current) return;
    try {
      await engineRef.current.play();
      setIsPlaying(true);
    } catch (err) {
      console.error('Failed to play audio:', err);
    }
  };

  const handleStop = () => {
    if (engineRef.current) {
      engineRef.current.stop();
      setIsPlaying(false);
    }
  };

  return (
    <div className="audio-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3>Deterministic Mapping</h3>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {!isPlaying ? (
            <button onClick={handlePlay} className="audio-button play">
              ▶ Play
            </button>
          ) : (
            <button onClick={handleStop} className="audio-button stop">
              ⏹ Stop
            </button>
          )}
        </div>
      </div>

      {audio.zoneMapping?.inspiration && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'rgba(159, 107, 255, 0.1)', borderRadius: '0.6rem', fontSize: '0.85rem' }}>
          <strong>Inspiration:</strong> {audio.zoneMapping.inspiration}
          {audio.zoneMapping.notes && <div style={{ marginTop: '0.25rem', opacity: 0.8 }}>{audio.zoneMapping.notes}</div>}
        </div>
      )}

      <div className="audio-grid">
        <div>
          <span>Instrument</span>
          <strong>{audio.voice.label}</strong>
          <small>{audio.voice.oscillator} · {audio.voice.harmonics}</small>
        </div>
        <div>
          <span>Key Family</span>
          <strong>{audio.key.name}</strong>
          <small>Scale degrees: {audio.key.scale.join(', ')}</small>
        </div>
        <div>
          <span>Tempo</span>
          <strong>{audio.tempo.bpm} BPM</strong>
          <small>
            {animationParams ? (
              <>
                🎬 Synced to animation · {Number(animationParams.duration) / 1000}s cycle
              </>
            ) : (
              <>
                {audio.tempo.label} · Swing {Math.round(audio.tempo.swing * 100)}%
              </>
            )}
          </small>
        </div>
      </div>
    </div>
  );
}

function Trait({ label, value }: { label: string; value?: string }) {
  return (
    <div className="trait-card">
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
    </div>
  );
}

export default App;
