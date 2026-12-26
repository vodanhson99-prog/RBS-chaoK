export default function NikonHelp({ platform }: { platform: string }) {
  if (!/Windows/i.test(platform)) return null
  return <details className="camera-help">
    <summary>Cài Nikon Webcam Utility (Windows)</summary>
    <p>Tải và tự chạy bộ cài đặt của Nikon, cắm và bật máy ảnh tương thích, rồi cấp quyền camera cho trình duyệt. Chọn Nikon Webcam Utility trong danh sách camera.</p>
    <a href="https://downloadcenter.nikonimglib.com/en/download/sw/220.html" target="_blank" rel="noopener noreferrer">Tải từ Nikon (mở tab mới)</a>
  </details>
}
