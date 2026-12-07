import React, { useId, useRef, useState, type CSSProperties } from 'react';
import { ContactRound, Moon, Plus, Sun, X } from 'lucide-react-native';
import { useTheme } from '../../../contexts/ThemeContext';
import { salesColors } from '../../../constants/experienceColors';
import { lanyardBrand, profileDetails, profileInitials, type WorkspaceProfileProps } from './profileDetails';
import { useWorkspaceLanyard } from './useWorkspaceLanyard';
import './workspace-profile.css';

function WorkspaceLanyard({ profile }: { profile: WorkspaceProfileProps }) {
  const [flipped, setFlipped] = useState(false);
  const { reducedMotion } = useTheme();
  const { stageRef, canvasRef, railRef, lanyardRef, gripRef, wasDragged } = useWorkspaceLanyard(lanyardBrand, reducedMotion);
  return <div className="workspace-id-stage" ref={stageRef}>
    <canvas className="workspace-id-rope" ref={canvasRef} aria-hidden />
    <div className="workspace-id-rail" ref={railRef} aria-hidden />
    <div className="workspace-id-lanyard" ref={lanyardRef}>
      <div className="workspace-id-strap" aria-hidden><span>{lanyardBrand}</span><span>{lanyardBrand}</span></div>
      <div className="workspace-id-clip" aria-hidden />
      <div className="workspace-id-badge">
        <div className="workspace-id-card" data-flipped={flipped}>
          <div className="workspace-id-face workspace-id-front" aria-hidden={flipped}>
            <div className="workspace-id-portrait" aria-hidden><Plus size={19} style={{ position: 'absolute', top: 12, left: 12 }} />{profileInitials(profile.name)}</div>
            <div className="workspace-id-identity">
              <p className="workspace-id-name">{profile.name}</p>
              {profile.role && <p className="workspace-id-role">{profile.role}</p>}
              {profile.workspace && <p className="workspace-id-workspace">{profile.workspace}</p>}
            </div>
            <p className="workspace-id-card-caption">Tap to flip</p>
          </div>
          <div className="workspace-id-face workspace-id-back" aria-hidden={!flipped}>
            <p className="workspace-id-details-title">Account details</p>
            <dl className="workspace-id-fields">
              {profileDetails(profile).map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={label.endsWith('ID') ? 'workspace-id-number' : undefined}>{value}</dd></div>)}
            </dl>
          </div>
        </div>
        <button type="button" className="workspace-id-grip" ref={gripRef}
          aria-label={flipped ? 'Show front of account ID' : 'Show account details'}
          onClick={(event) => {
            if (event.detail === 0 || !wasDragged.current) setFlipped((current) => !current);
            wasDragged.current = false;
          }} />
      </div>
    </div>
  </div>;
}

export function WorkspaceProfile(profile: WorkspaceProfileProps) {
  const { isDark, reducedMotion, toggleTheme, colors } = useTheme();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  const paint = salesColors[isDark ? 'dark' : 'light'];
  const material = {
    '--id-surface': paint.surface, '--id-canvas': paint.canvas, '--id-edge': paint.line,
    '--id-text': paint.ink, '--id-muted': paint.muted, '--id-accent': paint.action, '--id-inset': paint.inset,
    '--id-overlay': colors.backdrop,
  } as CSSProperties;
  return <div className="workspace-profile" style={material} data-motion={reducedMotion ? 'reduced' : undefined}>
    <button type="button" ref={trigger} className="workspace-profile-trigger" aria-label="Open account ID" aria-haspopup="dialog"
      onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
      <span className="workspace-profile-initials" aria-hidden>{profileInitials(profile.name)}</span>
      {!profile.compact && <span className="workspace-profile-copy"><strong>{profile.name}</strong>
        <span>{[profile.role, profile.employeeId].filter(Boolean).join(' · ')}</span></span>}
    </button>
    <dialog ref={dialog} className="workspace-id-dialog" aria-labelledby={title} aria-describedby={description}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      <div className="workspace-id-drawer">
        <header className="workspace-id-drawer-header">
          <div className="workspace-id-drawer-brand"><ContactRound size={21} color={paint.action} /><h2 id={title}>Nexsyrus ID</h2></div>
          <div className="workspace-id-header-actions">
            <button type="button" className="workspace-id-close" onClick={toggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
              {isDark ? <Sun size={19} color={paint.action} /> : <Moon size={19} color={paint.action} />}
            </button>
            <button type="button" className="workspace-id-close" onClick={() => dialog.current?.close()} aria-label="Close account ID" autoFocus>
              <X size={21} color={paint.muted} />
            </button>
          </div>
        </header>
        <p id={description} className="workspace-id-sr-only">Profile and account details for the signed-in user.</p>
        <div className="workspace-id-drawer-body">{open && <WorkspaceLanyard profile={profile} />}</div>
      </div>
    </dialog>
  </div>;
}
