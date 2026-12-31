import React from 'react';

export default function CyberBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#09090b]">
      {/* Subtle fixed dot-grid */}
      <div className="absolute inset-0 studio-dot-grid opacity-60" />

      {/* Top ambient radial spotlight (520px tall) */}
      <div
        className="absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            'radial-gradient(ellipse 55% 70% at 50% -12%, rgba(124, 58, 237, 0.22), transparent 68%), radial-gradient(ellipse 38% 60% at 88% -8%, rgba(16, 185, 129, 0.12), transparent 65%), radial-gradient(ellipse 38% 60% at 12% -8%, rgba(56, 189, 248, 0.10), transparent 65%)',
        }}
      />
    </div>
  );
}
