import blossom from '../assets/pixel/tet/blossom.svg'
import branch from '../assets/pixel/tet/mai.svg'
import lantern from '../assets/pixel/tet/lantern.svg'
import envelope from '../assets/pixel/tet/lixi.svg'
import sparkle from '../assets/pixel/tet/sparkle.svg'
import bench from '../assets/pixel/lab/pick-bench.svg'
import rover from '../assets/pixel/lab/workshop-rover.svg'
import './PixelScene.css'
const url = (asset: { src: string } | string) => typeof asset === 'string' ? asset : asset.src

export default function PixelScene({ theme, paused = false }: { theme: 'tet' | 'lab'; paused?: boolean }) {
  return <div className="scene" data-scene={theme} data-paused={paused} aria-hidden="true">
    {theme === 'tet' ? <>
      <img className="branch" src={url(branch)} alt="" /><img className="lantern" src={url(lantern)} alt="" />
      <img className="petal petal-one" src={url(blossom)} alt="" /><img className="petal petal-two" src={url(blossom)} alt="" />
      <img className="spark" src={url(sparkle)} alt="" /><img className="envelope" src={url(envelope)} alt="" />
    </> : <><div className="rail" /><img className="rover" src={url(rover)} alt="" /><img className="bench" src={url(bench)} alt="" /><i className="spark lab-spark" /></>}
  </div>
}
