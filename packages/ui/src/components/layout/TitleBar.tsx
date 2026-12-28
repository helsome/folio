import React from 'react';

export const TitleBar: React.FC = () => {
  const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (!userAgent.includes('Macintosh') || !userAgent.includes('Electron/')) return null;

  // macOS reserves its native traffic lights in the renderer with hiddenInset.
  return <div className="folio-native-titlebar" data-tauri-drag-region aria-hidden="true" />;
};
