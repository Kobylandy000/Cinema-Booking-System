export default function Art({id}:{id:number}){
  return <div className="art" aria-hidden="true"><div className="still" style={{
    backgroundPosition: (id%2?'99.72%':'0.28%')+' '+[0.32,49.9,99.53][Math.floor(id/2)]+'%'
  }}/></div>
}
