// Lättviktig Capacitor-bootstrap: körs bara på native-platform, no-op i webbläsare.
// Importerar plugins dynamiskt så bundlestorleken för webben inte påverkas.

export async function initCapacitor(): Promise<void> {
  const cap = (globalThis as any).Capacitor;
  if (!cap?.isNativePlatform?.()) return;

  try {
    const [{ SplashScreen }, { StatusBar, Style }, { App }] = await Promise.all([
      import('@capacitor/splash-screen'),
      import('@capacitor/status-bar'),
      import('@capacitor/app'),
    ]);

    await StatusBar.setBackgroundColor({ color: '#0f172a' }).catch(() => {});
    await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

    // Hide splash när React monterat (en mikro-tick efter init räcker)
    setTimeout(() => SplashScreen.hide().catch(() => {}), 0);

    // Hårdvarubakåt-knapp på Android: stäng appen om vi är på root, annars history.back
    App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else App.exitApp().catch(() => {});
    });
  } catch (err) {
    console.warn('Capacitor init misslyckades:', err);
  }
}
