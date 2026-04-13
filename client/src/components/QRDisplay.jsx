/**
 * QR code image + large short code + clickable join URL.
 * Displayed on the host/projector screen.
 *
 * @param {{ qrDataUrl: string|null, shortCode: string, joinUrl: string }} props
 */
export default function QRDisplay({ qrDataUrl, shortCode, joinUrl }) {
  return (
    <div className="qr-display">
      <span className="qr-label">Scan to join</span>

      {qrDataUrl
        ? <img src={qrDataUrl} alt="QR Code" className="qr-img" />
        : <div className="qr-placeholder">QR unavailable</div>
      }

      <span className="short-code">{shortCode}</span>

      {joinUrl && (
        <a
          className="qr-join-url"
          href={joinUrl}
          target="_blank"
          rel="noreferrer"
          title="Click to open join page"
        >
          {joinUrl}
        </a>
      )}

      <span className="qr-hint">or go to /join and type the code</span>
    </div>
  );
}

