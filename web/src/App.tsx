import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

const Booth = lazy(() => import('./pages/Booth'))
const Download = lazy(() => import('./pages/Download'))
const Home = lazy(() => import('./pages/Home'))
const Result = lazy(() => import('./pages/Result'))
const Print = lazy(() => import('./pages/Print'))
const Remote = lazy(() => import('./pages/Remote'))
const Staff = lazy(() => import('./pages/Staff'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<main role="status">Đang tải…</main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/booth/:templateId" element={<Booth />} />
          <Route path="/result/:token" element={<Result />} />
          <Route path="/print/:token" element={<Print />} />
          <Route path="/remote" element={<Remote />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/p/:token" element={<Download />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
