import type { ReactNode } from 'react';
import './欢迎封面.css';

/** Public cover uses no workspace preferences or personal data. */
export function WelcomeCover({ onEnter, busy = false, error, children }: {
  onEnter?: () => void; busy?: boolean; error?: string; children?: ReactNode;
}) {
  return <main className="welcome-cover" data-testid="welcome-cover">
    <section className="welcome-cover-copy">
      <span className="welcome-eyebrow">PET SUITCASE · A LITTLE HOME, A BIG JOURNEY</span>
      <h1>带上毛孩子，<br /><em>安心去下一站。</em></h1>
      <p>从一间小屋开始，把准备的每一步，<br />慢慢装进我们的行李箱。</p>
      <button className="welcome-enter" type="button" onClick={onEnter} disabled={busy || !onEnter}>{busy ? '正在整理小屋…' : error ? '重新打开小屋' : '推门进入'}<span aria-hidden="true">→</span></button>
      {busy && <p className="welcome-note" role="status">马上就好，下一站和你一起。</p>}
      {error && <p className="welcome-error" role="alert">{error}</p>}
      {children}
      <small className="welcome-note">先认识小旅伴，再一起选择这次的目的地。</small>
    </section>
    <div className="welcome-cover-art" aria-hidden="true">
      <img className="welcome-room" src={`${import.meta.env.BASE_URL}assets/rooms/room-warm.webp`} alt="" />
      <div className="welcome-art-note">我们的小屋，等你推门。<span>ONE LITTLE STEP AT A TIME</span></div>
    </div>
  </main>;
}
