import React, {useLayoutEffect, useRef, useState} from 'react'
import type {CaptureScreenProps, CaptureAction} from './types'
import './themes.css'
import './CaptureScreen.css'
import blossom from '../assets/pixel/tet/blossom.svg'
import rover from '../assets/pixel/lab/workshop-rover.svg'

export default function CaptureScreen({state: screen, theme, preview, previewAspect=16/9, onAction, allowRetake=true, kiosk=false, gestureReady=false, frameArt, firstSeconds=5}: CaptureScreenProps) {
  const stage = useRef<HTMLElement>(null)
  const [size, setSize] = useState({width:0,height:0})
  const aspect = Number.isFinite(previewAspect) && previewAspect > 0 ? previewAspect : 16/9
  const lowerGap = Math.max(0,(size.height-size.width/aspect)/2), sideGap = Math.max(0,(size.width-size.height*aspect)/2)
  const copy = screen.phase==='opening'?'Đang mở camera…':screen.phase==='camera-error'?screen.message:screen.phase==='ready'?(kiosk?(gestureReady?'Vẽ chữ S bằng ngón trỏ, chạm hoặc nhấn Space để chụp.':'Chạm màn hình hoặc nhấn Space để chụp.'):'Đứng gọn trong vùng xem trước.'):screen.phase==='countdown'?String(screen.seconds):screen.phase==='captured'?'Đã chụp tấm '+screen.shot+' / '+screen.total:screen.phase==='review'?(screen.message??'Chọn tấm cần chụp lại hoặc dùng ảnh này.'):screen.phase==='interrupted'?'Chưa chụp tấm này.'+(screen.saved?' Đã giữ '+screen.saved+' tấm trước.':''):screen.phase==='saving'?'Đang lưu…':screen.phase==='saved-local'?'Đã lưu tại booth':'Có thể nhận ảnh'
  const progress = 'shot' in screen ? `Tấm ${screen.shot} / ${screen.total}` : screen.phase==='review' ? `Tấm ${screen.selectedShot} / ${screen.total}` : ''
  const duration = screen.phase==='ready' ? Math.ceil((screen.total-screen.shot+1)*5.45) : 0
  const announcement = screen.phase==='countdown' ? `${screen.seconds===1?'Chuẩn bị chụp. ':''}Tấm ${screen.shot} trên ${screen.total}, còn ${screen.seconds} giây.` : copy
  let primary: {label:string; action:CaptureAction}|undefined
  if(screen.phase==='ready') primary={label:screen.resuming?'Tiếp tục':'Bắt đầu chụp',action:{type:'start'}}
  else if(screen.phase==='camera-error'&&screen.retryable) primary={label:'Thử lại',action:{type:'retry-camera'}}
  else if(screen.phase==='interrupted'&&screen.cameraReady) primary={label:kiosk?'Thử lại tấm này':'Tiếp tục',action:{type:'start'}}
  else if(screen.phase==='review') primary={label:'Dùng ảnh này',action:{type:'confirm'}}
  else if(screen.phase==='deliverable') primary={label:'Nhận ảnh',action:{type:'open-delivery'}}
  useLayoutEffect(()=>{const el=stage.current;if(!el)return;const ro=new ResizeObserver(()=>setSize({width:el.clientWidth,height:el.clientHeight}));ro.observe(el);return()=>ro.disconnect()},[])
  const previousFocus = useRef<HTMLElement | null>(null)
  useLayoutEffect(()=>{const active=previousFocus.current;const el=stage.current;if(active && el && !active.isConnected && document.activeElement===document.body){const target=screen.phase==='countdown'?null:el.querySelector<HTMLElement>('[data-primary]');(target??el.querySelector<HTMLElement>('[data-back]'))?.focus()}},[screen.phase])
  const key=(e:React.KeyboardEvent)=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()}
  return <main ref={stage} onFocusCapture={event => { previousFocus.current = event.target }} className="capture-stage stage" data-testid="stage" data-kiosk={kiosk || undefined} data-theme={theme} data-phase={screen.phase} style={{'--aspect':aspect} as React.CSSProperties}>
    {(theme==='tet'||theme==='lab')&&<div className="viewfinder" aria-hidden="true"><i/><i/><i/><i/></div>}
    <div className="media" data-testid="preview-content">{screen.phase!=='opening'&&screen.phase!=='camera-error'&&(screen.phase!=='interrupted'||screen.cameraReady)&&preview}{kiosk && (screen.phase==='ready' || (screen.phase==='interrupted' && screen.cameraReady)) && <button type="button" className="tap-camera" tabIndex={-1} aria-hidden="true" onClick={() => onAction({type:'start'})} />}</div>
    {!kiosk&&(theme==='tet'||theme==='lab')&&(lowerGap>=145||sideGap>=96)&&<img className={`capture-art ${lowerGap<145?'side-art':''}`} src={theme==='tet'?blossom.src:rover.src} alt=""/>}
    {kiosk && frameArt && <img className="capture-frame-transition" src={frameArt} alt="" />}
    <header>{!kiosk&&<span className="badge brand">RBS / CHỤP ẢNH</span>}{progress&&<span className="badge"><span aria-hidden="true">▣</span><span>{progress}</span></span>}</header>
    <div className={`guidance ${lowerGap>=66?'in-gap':''}`}>{screen.phase==='review'&&<div className="review" aria-label="Chọn tấm ảnh">{Array.from({length:screen.total},(_,i)=><button key={i} type="button" aria-label={`Tấm ${i+1}`} aria-pressed={screen.selectedShot===i+1} onClick={()=>onAction({type:'select-shot',shot:i+1})}>{i+1}</button>)}{allowRetake&&<button type="button" onClick={()=>onAction({type:'retake',shot:screen.selectedShot})}>Chụp lại tấm {screen.selectedShot}</button>}</div>}{!kiosk&&screen.phase==='ready'&&<p className="detail">{screen.resuming?'Còn':'Cả lượt'} khoảng {duration} giây · 5 giây mỗi tấm</p>}{screen.phase==='countdown'&&screen.seconds===1&&<p className="detail" aria-hidden="true">Chuẩn bị chụp!</p>}<p data-first-tick={kiosk && screen.phase==='countdown' && screen.seconds===firstSeconds || undefined} className={`cue ${screen.phase==='countdown'?'number':''}`} data-testid="capture-cue" aria-hidden={screen.phase==='countdown'}>{copy}</p></div>
    <p className="sr" role="status" aria-atomic="true">{announcement}</p><footer><button key={screen.phase==='countdown'?'cancel':'back'} type="button" data-back onKeyDown={key} onClick={()=>onAction({type:screen.phase==='countdown'?'cancel-countdown':'back'})}>{screen.phase==='countdown'?'Hủy đếm':'Quay lại'}</button>{primary&&<button type="button" data-primary className="capture-primary" onKeyDown={key} onClick={()=>onAction(primary.action)}>{primary.label}</button>}</footer>
  </main>
}
export {CaptureScreen}
