import React, { useId, useRef, useState, type CSSProperties } from 'react';
import { Camera, ChevronRight, ContactRound, KeyRound, Moon, RotateCw, Sun, X } from 'lucide-react-native';
import { useTheme } from '../../../contexts/ThemeContext';
import { salesColors } from '../../../constants/experienceColors';
import { lanyardBrand, profileDetails, profileInitials, type WorkspaceProfileProps } from './profileDetails';
import { checkProfilePhotoSize, profilePhotoHelp, profilePhotoTypes, useProfilePhoto } from './useProfilePhoto';
import { useWorkspaceLanyard } from './useWorkspaceLanyard';
import './workspace-profile.css';

function ProfilePortrait({ name, photo }: { name: string; photo: string | null }) {
  return <>{profileInitials(name)}{photo && <img src={photo} alt="" />}</>;
}

function WorkspaceLanyard({ profile, photo }: { profile: WorkspaceProfileProps; photo: string | null }) {
  const [flipped, setFlipped] = useState(false);
  const { reducedMotion } = useTheme();
  const { stageRef, canvasRef, lanyardRef, tiltRef, gripRef, wasDragged } = useWorkspaceLanyard(lanyardBrand, reducedMotion);

  return (
    <div className="workspace-id-stage" ref={stageRef}>
      <canvas className="workspace-id-rope" ref={canvasRef} aria-hidden />
      <div className="workspace-id-rail" aria-hidden />
      <div className="workspace-id-lanyard" ref={lanyardRef}>
        <div className="workspace-id-strap" aria-hidden><span>{lanyardBrand}</span><span>{lanyardBrand}</span></div>
        <div className="workspace-id-clip" aria-hidden />
        <div className="workspace-id-badge" ref={tiltRef}>
          <div className="workspace-id-card" data-flipped={flipped}>
            <div className="workspace-id-face workspace-id-front" aria-hidden={flipped}>
              <div className="workspace-id-cover" aria-hidden>
                <span className="workspace-id-wordmark"><ContactRound size={15} /> NexSyrus</span>
                <span className="workspace-id-portrait"><ProfilePortrait name={profile.name} photo={photo} /></span>
              </div>
              <div className="workspace-id-identity">
                <p className="workspace-id-name">{profile.name}</p>
                {profile.role && <p className="workspace-id-role">{profile.role}</p>}
                {profile.workspace && <p className="workspace-id-workspace">{profile.workspace}</p>}
                {profile.employeeId && <p className="workspace-id-employee"><span>Employee ID</span> {profile.employeeId}</p>}
              </div>
              <div className="workspace-id-card-caption" aria-hidden><RotateCw size={13} /> View details</div>
            </div>
            <div className="workspace-id-face workspace-id-back" aria-hidden={!flipped}>
              <div className="workspace-id-details-title"><ContactRound size={18} /> Account details</div>
              <dl className="workspace-id-fields">
                {profileDetails(profile).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className={label.endsWith('ID') ? 'workspace-id-number' : undefined}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="workspace-id-card-caption" aria-hidden><RotateCw size={13} /> Back to portrait</div>
            </div>
          </div>
          <button
            type="button"
            className="workspace-id-grip"
            ref={gripRef}
            aria-label={flipped ? 'Show front of account ID' : 'Show account details'}
            onClick={(event) => {
              if (event.detail === 0 || !wasDragged.current) setFlipped((current) => !current);
              wasDragged.current = false;
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceProfile(profile: WorkspaceProfileProps) {
  const { isDark, reducedMotion, toggleTheme, colors } = useTheme();
  const { photo, busy, notice, uploadPhoto } = useProfilePhoto(profile.accountId);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const title = useId();
  const photoHelp = useId();
  const paint = salesColors[isDark ? 'dark' : 'light'];
  const material = {
    '--id-surface': paint.surface, '--id-canvas': paint.canvas, '--id-edge': paint.line,
    '--id-text': paint.ink, '--id-muted': paint.muted, '--id-accent': paint.action,
    '--id-error': colors.error, '--id-overlay': colors.backdrop,
  } as CSSProperties;

  return (
    <div className="workspace-profile" style={material} data-motion={reducedMotion ? 'reduced' : undefined} data-theme={isDark ? 'dark' : 'light'}>
      <button type="button" ref={trigger} className="workspace-profile-trigger" aria-label="Open account ID" aria-haspopup="dialog"
        onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
        <span className="workspace-profile-initials" aria-hidden><ProfilePortrait name={profile.name} photo={photo} /></span>
        {!profile.compact && <span className="workspace-profile-copy"><strong>{profile.name}</strong>
          <span>{profile.role || profile.employeeId}</span></span>}
      </button>
      <dialog ref={dialog} className="workspace-id-dialog" aria-labelledby={title}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onClose={() => { setOpen(false); trigger.current?.focus(); }}>
        <div className="workspace-id-drawer">
          <header className="workspace-id-drawer-header">
            <div className="workspace-id-drawer-brand"><span><ContactRound size={21} /></span><h2 id={title}>NexSyrus ID</h2></div>
            <div className="workspace-id-header-actions">
              <button type="button" className="workspace-id-close" onClick={toggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
                {isDark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
              <button type="button" className="workspace-id-close" onClick={() => dialog.current?.close()} aria-label="Close account ID" autoFocus>
                <X size={21} />
              </button>
            </div>
          </header>
          <div className="workspace-id-drawer-body">
            {open && <WorkspaceLanyard profile={profile} photo={photo} />}
            {profile.accountId && <div className="workspace-id-photo">
              <div className="workspace-id-photo-row">
                <span className="workspace-id-photo-icon" aria-hidden><Camera size={19} /></span>
                <div className="workspace-id-photo-copy">
                  <strong>Profile photo</strong>
                  <p id={photoHelp}>{profilePhotoHelp}</p>
                </div>
                <button type="button" className="workspace-id-upload" disabled={busy} aria-describedby={photoHelp}
                  onClick={() => fileInput.current?.click()}>
                  {busy ? 'Saving…' : photo ? 'Change photo' : 'Upload photo'}
                </button>
                <input hidden ref={fileInput} type="file" accept={profilePhotoTypes.join(',')}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (!file) return;
                    void uploadPhoto(() => {
                      checkProfilePhotoSize(file.size);
                      const form = new FormData();
                      form.append('photo', file);
                      return form;
                    });
                  }} />
              </div>
              <p className="workspace-id-photo-status" role="status" data-error={notice?.error || undefined}>{notice?.text}</p>
              {profile.onChangePassword && <button type="button" className="workspace-id-photo-row workspace-id-password"
                onClick={() => { dialog.current?.close(); profile.onChangePassword?.(); }}>
                <span className="workspace-id-photo-icon" aria-hidden><KeyRound size={19} /></span>
                <span>Change password</span>
                <ChevronRight size={17} aria-hidden />
              </button>}
            </div>}
          </div>
        </div>
      </dialog>
    </div>
  );
}
