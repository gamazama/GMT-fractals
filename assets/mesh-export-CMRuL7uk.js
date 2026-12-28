var ia=Object.defineProperty;var la=(e,t,o)=>t in e?ia(e,t,{enumerable:!0,configurable:!0,writable:!0,value:o}):e[t]=o;var Q=(e,t,o)=>la(e,typeof t!="symbol"?t+"":t,o);import{U as ca,aH as Be,j as x,cl as Me,cm as ua,cn as dt,af as De,bC as Vt,bJ as nt,az as he,f as _o,co as fa,Q as da,R as ha,o as ma}from"./CollapsibleSection-CTB_hwtn.js";import{r as de,R as Ce}from"./react-KfUPlHYY.js";import{A as pa}from"./AppErrorBoundary-CmFU1tTl.js";import{bn as va}from"./FormulaFormat-CHEfMUeq.js";import{m as ga,aP as xa,aQ as ba,aR as ya,aS as Sa,aT as io,aU as wa,aV as lo,aW as Ca,aX as Ea}from"./weaveMigration-BRpLVgey.js";import{a as Ee,V as He,g as ze,e as co}from"./three-vis8_dz6.js";import"./pako-DwGzBETv.js";import"./gradientStopReducer-CZGBUxrN.js";import"./installStateLibrary-B2zb_X4f.js";import"./stateLibraryUndo-DMsyorJ4.js";import"./gradientSeam-1rKDIi3B.js";import"./sectionReveal-DiI6o9FU.js";import"./textClipboard-51EdUkCg.js";const Ue={estimator:0,distanceMetric:0,surfaceThreshold:0,fudgeFactor:1,detail:1,pixelThreshold:.5};let st=null;function Ta(e){st=e}function Ma(){st=null}function Aa(e,t,o){st==null||st(e,t,o)}const uo=[3,3,3],fo=[0,0,0];function Ra(){const e=new Date;return e.toTimeString().split(" ")[0]+"."+String(e.getMilliseconds()).padStart(3,"0")}const q=ca()((e,t)=>({selectedFormulaId:"Mandelbulb",loadedDefinition:null,formulaParams:{},weaveState:null,loadedFilename:null,loadError:null,qualitySettings:{...Ue},resolution:512,iters:12,deType:"auto",deSamples:2,zSubSlices:4,minFeature:"auto",cavityFill:"2",closingRadius:0,newton:!0,newtonSteps:6,smoothPasses:3,smoothLambda:.5,colorSamples:8,colorJitter:.5,exportFormat:"vdb",customFilename:"",vdbColor:!1,bboxCenter:fo,bboxSize:uo,bboxLock:!1,clipOutsideBounds:!1,isRunning:!1,isCancelled:!1,progress:0,phaseProgress:0,phaseName:"",status:"",logEntries:[],memoryBlocks:[],lastMesh:null,lastBaseName:"",lastBlob:null,lastFilename:"",lastTimings:null,smoothingSkipped:!1,useNarrowBand:!1,gl:null,setSelectedFormula:o=>e({selectedFormulaId:o}),setLoadedDefinition:o=>e({loadedDefinition:o}),setFormulaParams:o=>e({formulaParams:o}),setWeaveState:o=>e({weaveState:o}),updateParam:(o,a)=>e(s=>({formulaParams:{...s.formulaParams,[o]:a}})),setLoadedFilename:o=>e({loadedFilename:o}),setLoadError:o=>e({loadError:o}),setQualitySettings:o=>e({qualitySettings:o}),updateQuality:(o,a)=>e(s=>({qualitySettings:{...s.qualitySettings,[o]:a}})),setResolution:o=>e({resolution:o}),setIters:o=>e({iters:o}),setDeType:o=>e({deType:o}),setDeSamples:o=>e({deSamples:o}),setZSubSlices:o=>e({zSubSlices:o}),setMinFeature:o=>e({minFeature:o}),setCavityFill:o=>e({cavityFill:o}),setClosingRadius:o=>e({closingRadius:o}),setNewton:o=>e({newton:o}),setNewtonSteps:o=>e({newtonSteps:o}),setSmoothPasses:o=>e({smoothPasses:o}),setSmoothLambda:o=>e({smoothLambda:o}),setColorSamples:o=>e({colorSamples:o}),setColorJitter:o=>e({colorJitter:o}),setExportFormat:o=>e({exportFormat:o}),setVdbColor:o=>e({vdbColor:o}),setCustomFilename:o=>e({customFilename:o}),setBboxCenter:o=>e({bboxCenter:o}),setBboxSize:o=>e({bboxSize:o}),setBboxLock:o=>e({bboxLock:o}),setClipOutsideBounds:o=>e({clipOutsideBounds:o}),resetBounds:()=>e({bboxCenter:[...fo],bboxSize:[...uo]}),setRunning:o=>e({isRunning:o}),setCancelled:o=>e({isCancelled:o}),setProgress:o=>e({progress:o}),setPhase:(o,a)=>e({phaseName:o,phaseProgress:a}),setStatus:o=>e({status:o}),addLog:(o,a="info")=>e(s=>({logEntries:[...s.logEntries,{time:Ra(),msg:o,type:a}]})),clearLog:()=>e({logEntries:[]}),memAlloc:(o,a,s,r)=>e(n=>{const i=n.memoryBlocks.findIndex(m=>m.id===o),l=[...n.memoryBlocks];return i>=0?l[i]={id:o,label:a,mb:s,color:r,freed:!1}:l.push({id:o,label:a,mb:s,color:r,freed:!1}),{memoryBlocks:l}}),memFree:o=>e(a=>({memoryBlocks:a.memoryBlocks.map(s=>s.id===o?{...s,freed:!0}:s)})),clearMemory:()=>e({memoryBlocks:[]}),setMesh:(o,a)=>e({lastMesh:o,lastBaseName:a}),setTimings:(o,a,s)=>e({lastTimings:o,smoothingSkipped:a,useNarrowBand:s}),setExportBlob:(o,a)=>e({lastBlob:o,lastFilename:a}),setGL:o=>e({gl:o}),resetMeshResult:()=>e({lastMesh:null,lastBaseName:"",lastBlob:null,lastFilename:"",lastTimings:null,smoothingSkipped:!1,gl:null,logEntries:[],memoryBlocks:[],progress:0,phaseName:"",status:""})}));function Wt(e){const t={};for(const[o,a]of Object.entries(e.formulaParams??{}))/^ws\d/.test(o)&&(t[o]=a);return Object.assign(t,e.weaveState??{}),Object.keys(t).length?t:void 0}function ko(e){var s,r,n,i;const t={};for(const l of e.parameters)l&&(t[l.id]=l.default);const o=(r=(s=e.defaultPreset)==null?void 0:s.features)==null?void 0:r.geometry;o&&(o.juliaMode&&(t.juliaMode=1),(o.juliaX!==void 0||o.juliaY!==void 0||o.juliaZ!==void 0)&&(t.julia={x:o.juliaX??0,y:o.juliaY??0,z:o.juliaZ??0}));const a=(i=(n=e.defaultPreset)==null?void 0:n.features)==null?void 0:i.coreMath;if(a)for(const l of e.parameters)l&&a[l.id]!==void 0&&(t[l.id]=a[l.id]);return t}function Io(e,t){var d,g,b,y;const o=q.getState(),{def:a,preset:s}=va(e);if(!a)throw new Error("No formula definition found in GMF");Be.get(a.id)||Be.register(a);const r=s&&ga(s),n=(r==null?void 0:r.formula)&&Be.get(r.formula)||a;o.setSelectedFormula(n.id),o.setLoadedDefinition(n),o.setLoadedFilename(t??null),o.setLoadError(null);const i={},l=(d=r==null?void 0:r.features)==null?void 0:d.coreMath,m=(g=r==null?void 0:r.features)==null?void 0:g.weave;for(const v of n.parameters){if(!v)continue;const E=v.feature==="weave"?m:l;i[v.id]=E&&E[v.id]!==void 0?E[v.id]:v.default}if(o.setFormulaParams(i),m){const v={};for(const[E,f]of Object.entries(m))E.startsWith("weave")&&(v[E]=f);o.setWeaveState(Object.keys(v).length>0?v:null)}else o.setWeaveState(null);(l==null?void 0:l.iterations)!==void 0&&o.setIters(Math.round(l.iterations));const p=(b=r==null?void 0:r.features)==null?void 0:b.geometry;p&&(p.juliaMode&&(i.juliaMode=1),(p.juliaX!==void 0||p.juliaY!==void 0||p.juliaZ!==void 0)&&(i.julia={x:p.juliaX??0,y:p.juliaY??0,z:p.juliaZ??0}),o.setFormulaParams(i));const u=(y=r==null?void 0:r.features)==null?void 0:y.quality;u?(o.setQualitySettings({estimator:u.estimator??0,distanceMetric:u.distanceMetric??0,surfaceThreshold:0,fudgeFactor:u.fudgeFactor??1,detail:u.detail??1,pixelThreshold:u.pixelThreshold??.5}),u.distanceMetric!==void 0&&(i.distanceMetric=u.distanceMetric),u.deBailout!==void 0&&(i.deBailout=u.deBailout),(u.distanceMetric!==void 0||u.deBailout!==void 0)&&o.setFormulaParams(i)):o.setQualitySettings({...Ue})}const Fa=()=>{const e=q(),t=q(m=>m.loadedFilename),o=q(m=>m.loadError),a=de.useRef(null),r=Be.getAll().map(m=>({label:m.name,value:m.id})),n=()=>{const m=q.getState();return m.lastMesh||m.lastBlob?window.confirm("Changing formula will clear the current mesh and export data. Continue?"):!0},i=m=>{var u,d;if(!n())return;e.resetMeshResult(),e.setSelectedFormula(m);const p=Be.get(m);if(p){e.setLoadedDefinition(p),e.setFormulaParams(ko(p)),e.setWeaveState(null),e.setLoadedFilename(null),e.setLoadError(null);const g=(d=(u=p.defaultPreset)==null?void 0:u.features)==null?void 0:d.quality;e.setQualitySettings(g?{estimator:g.estimator??Ue.estimator,distanceMetric:g.distanceMetric??Ue.distanceMetric,surfaceThreshold:Ue.surfaceThreshold,fudgeFactor:g.fudgeFactor??Ue.fudgeFactor,detail:g.detail??Ue.detail,pixelThreshold:g.pixelThreshold??Ue.pixelThreshold}:{...Ue})}},l=m=>{var d;const p=(d=m.target.files)==null?void 0:d[0];if(!p)return;if(!n()){m.target.value="";return}e.resetMeshResult(),e.setLoadError(null);const u=new FileReader;u.onload=()=>{try{Io(u.result,p.name)}catch(g){console.error("Failed to load GMF file:",g),e.setLoadError("Failed to parse GMF: "+g.message),e.setLoadedFilename(null)}},u.readAsText(p),m.target.value=""};return x.jsxs("div",{className:"flex flex-col gap-1.5",children:[x.jsx(Me,{value:e.selectedFormulaId,options:r,onChange:i,fullWidth:!0}),x.jsx("button",{onClick:()=>{var m;return(m=a.current)==null?void 0:m.click()},className:"text-[11px] px-3 py-1.5 bg-info/60 text-info border border-info/40 rounded hover:bg-info/60 cursor-pointer font-mono",children:"Load GMF..."}),t&&x.jsx("div",{className:"text-[10px] text-fg-muted truncate px-0.5",title:t,children:t}),o&&x.jsx("div",{className:"text-[10px] text-danger bg-danger/20 px-2 py-1 rounded",children:o}),x.jsx("input",{ref:a,type:"file",accept:".gmf",className:"hidden",onChange:l})]})},It=({primaryAxis:e,secondaryAxis:t,disabled:o,onHover:a})=>x.jsx("div",{className:`w-6 h-9 md:h-[26px] flex-shrink-0 cursor-move overflow-hidden transition-all duration-150 ease-out relative bg-line/[0.08] border border-line/5 ${o?"opacity-30 pointer-events-none":""}`,onMouseEnter:()=>a==null?void 0:a(!0),onMouseLeave:()=>a==null?void 0:a(!1),title:`Drag: Horizontal=${e.toUpperCase()}, Vertical=${t.toUpperCase()}`,children:x.jsx("div",{className:"absolute inset-0 flex items-center justify-center opacity-50",children:x.jsx("div",{className:"w-3 h-3 border border-line/20 rotate-45"})})}),$t=({value:e,onChange:t,mode:o="normal",modeToggleable:a=!1,axes:s,axisConfig:r,showDualAxisPads:n=!0,showRotationGizmo:i=!1,label:l,disabled:m=!1,trackKeys:p,trackLabels:u,interactionMode:d="param",headerRight:g,onContextMenu:b,dataHelpId:y})=>{const v=e.w!==void 0,E=e.z!==void 0,[f,S]=Ce.useState(e),[C,j]=Ce.useState(null),[I,R]=Ce.useState(o),L=de.useRef(!1),G=de.useRef(null);de.useEffect(()=>{L.current||S(e)},[e.x,e.y,e.z,e.w,E,v]);const h=I==="rotation",c=Ce.useCallback(A=>{var P,$;return h?ua:(r==null?void 0:r.mapping)||((P=s==null?void 0:s.x)==null?void 0:P.mapping)||(($=s==null?void 0:s.y)==null?void 0:$.mapping)},[h,r,s]),_=Ce.useCallback(A=>{if(h)return{min:-2*Math.PI,max:2*Math.PI};const P=(s==null?void 0:s[A])||r;return{min:(P==null?void 0:P.min)??-1e4,max:(P==null?void 0:P.max)??1e4,hardMin:P==null?void 0:P.hardMin,hardMax:P==null?void 0:P.hardMax}},[h,s,r]),F=Ce.useCallback(()=>{L.current=!0,G.current={...f}},[f]),k=Ce.useCallback(()=>{G.current=null,L.current=!1},[]),B=Ce.useCallback((A,P)=>{const $={...f,[A]:P};S($),t($)},[f,t]),T=Ce.useCallback((A,P,$,X)=>{const V={...G.current||f,[A]:$,[P]:X};S(V),t(V)},[f,t]),N=C==="xy",D=C==="xy"||C==="zy",M=C==="zy"||C==="wz",z=C==="wz",w=(A,P)=>{const $=_(P),X=c(P),H=s==null?void 0:s[P];return{variant:"compact",showTrack:!0,disabled:m,highlight:A===0?N:A===1?D:A===2?M:z,mapping:X,min:$.min,max:$.max,hardMin:$.hardMin,hardMax:$.hardMax,step:h?.01:(r==null?void 0:r.step)??(H==null?void 0:H.step)??.01,...r,...H}},O=()=>a?x.jsx("button",{onClick:()=>R(A=>A==="rotation"?"normal":"rotation"),className:`text-[10px] p-1 rounded transition-colors ${I==="rotation"?"text-accent-400 bg-accent-500/20":"text-fg-dim hover:text-fg-tertiary"}`,title:I==="rotation"?"Rotation mode (π units)":"Normal mode",children:"⟳"}):null;return x.jsxs("div",{className:"mb-px","data-help-id":y,onContextMenu:b,children:[l&&x.jsx("div",{className:"flex items-stretch bg-line/[0.12] rounded-t-sm h-9 md:h-[26px] overflow-hidden border-b border-line/5",children:x.jsxs("div",{className:"flex-1 flex items-center gap-2 px-2 min-w-0",children:[a&&O(),g,x.jsxs("label",{className:`text-[10px] font-medium tracking-tight select-none flex items-center gap-2 truncate pointer-events-none ${m?"text-fg-faint":"text-fg-muted"}`,children:[l,h&&x.jsx("span",{className:"text-[8px] text-accent-400/60",children:"(π)"})]})]})}),x.jsx("div",{className:"relative h-9 md:h-[26px] flex items-center touch-none overflow-hidden rounded-b-sm",style:{touchAction:"none"},children:x.jsxs("div",{className:"flex gap-px w-full h-full",children:[x.jsxs("div",{className:"flex-1 flex items-center relative group",children:[x.jsx("div",{className:`absolute top-0 bottom-0 left-0 w-5 flex items-center justify-center border-r border-line/10 bg-line/[0.05] pointer-events-none select-none z-10 ${dt[0].text}`,children:x.jsx("span",{className:"text-[10px] font-bold",children:"X"})}),x.jsx("div",{className:"flex-1 pl-5",children:x.jsx(De,{value:f.x,onChange:A=>B("x",A),onDragStart:F,onDragEnd:k,...w(0,"x")})})]}),n&&x.jsx(It,{primaryAxis:"x",secondaryAxis:"y",primaryValue:f.x,secondaryValue:f.y,min:r==null?void 0:r.min,max:r==null?void 0:r.max,step:r==null?void 0:r.step,onUpdate:(A,P)=>T("x","y",A,P),onDragStart:F,onDragEnd:k,disabled:m,onHover:A=>j(A?"xy":null)}),x.jsxs("div",{className:"flex-1 flex items-center relative group",children:[x.jsx("div",{className:`absolute top-0 bottom-0 left-0 w-5 flex items-center justify-center border-r border-line/10 bg-line/[0.05] pointer-events-none select-none z-10 ${dt[1].text}`,children:x.jsx("span",{className:"text-[10px] font-bold",children:"Y"})}),x.jsx("div",{className:"flex-1 pl-5",children:x.jsx(De,{value:f.y,onChange:A=>B("y",A),onDragStart:F,onDragEnd:k,...w(1,"y")})})]}),E&&n&&x.jsx(It,{primaryAxis:"z",secondaryAxis:"y",primaryValue:f.z??0,secondaryValue:f.y,min:r==null?void 0:r.min,max:r==null?void 0:r.max,step:r==null?void 0:r.step,onUpdate:(A,P)=>T("z","y",A,P),onDragStart:F,onDragEnd:k,disabled:m,onHover:A=>j(A?"zy":null)}),E&&x.jsxs("div",{className:"flex-1 flex items-center relative group",children:[x.jsx("div",{className:`absolute top-0 bottom-0 left-0 w-5 flex items-center justify-center border-r border-line/10 bg-line/[0.05] pointer-events-none select-none z-10 ${dt[2].text}`,children:x.jsx("span",{className:"text-[10px] font-bold",children:"Z"})}),x.jsx("div",{className:"flex-1 pl-5",children:x.jsx(De,{value:f.z??0,onChange:A=>B("z",A),onDragStart:F,onDragEnd:k,...w(2,"z")})})]}),v&&n&&x.jsx(It,{primaryAxis:"x",secondaryAxis:"z",primaryValue:f.w??0,secondaryValue:f.z??0,min:r==null?void 0:r.min,max:r==null?void 0:r.max,step:r==null?void 0:r.step,onUpdate:(A,P)=>T("w","z",A,P),onDragStart:F,onDragEnd:k,disabled:m,onHover:A=>j(A?"wz":null)}),v&&x.jsxs("div",{className:"flex-1 flex items-center relative group",children:[x.jsx("div",{className:`absolute top-0 bottom-0 left-0 w-5 flex items-center justify-center border-r border-line/10 bg-line/[0.05] pointer-events-none select-none z-10 ${dt[3].text}`,children:x.jsx("span",{className:"text-[10px] font-bold",children:"W"})}),x.jsx("div",{className:"flex-1 pl-5",children:x.jsx(De,{value:f.w??0,onChange:A=>B("w",A),onDragStart:F,onDragEnd:k,...w(3,"w")})})]})]})})]})},Pa=({definition:e,params:t,onUpdate:o})=>{const a=q(d=>d.loadedDefinition),s=q(d=>d.formulaParams),r=q(d=>d.updateParam),n=e||a,i=t||s,l=o||r;if(!n)return null;const m=n.parameters.filter(d=>d!==null),p=i.juliaMode??0,u=i.julia??{x:0,y:0,z:0};return x.jsxs("div",{className:"flex flex-col gap-px",children:[m.map(d=>{const g=i[d.id],b=d.type||"float";if(d.mode==="toggle"){const y=g?typeof g=="number"?g>0:!!g:!1;return x.jsx(Vt,{label:d.label,value:y,onChange:v=>l(d.id,v?1:0)},d.id)}if(b==="vec2"||b==="vec3"||b==="vec4"){const y=g??d.default??{x:0,y:0,z:0,w:0};return x.jsx($t,{label:d.label,value:y,onChange:v=>l(d.id,v),axisConfig:{min:d.min,max:d.max,step:d.step||.01},showDualAxisPads:b!=="vec2"},d.id)}return x.jsx(De,{label:d.label,value:g??d.default??0,onChange:y=>l(d.id,y),min:d.min,max:d.max,step:d.step||.01,defaultValue:d.default,variant:"full"},d.id)}),x.jsxs("div",{className:"border-t border-line/5 mt-1 pt-1",children:[x.jsx(Vt,{label:"Julia Mode",value:p>.5,onChange:d=>l("juliaMode",d?1:0)}),p>.5&&x.jsx($t,{label:"Julia Offset",value:u,onChange:d=>l("julia",d),axisConfig:{min:-4,max:4,step:.01}})]})]})};function Ke({label:e,children:t}){return x.jsxs("div",{className:"flex flex-col gap-px border-t border-line/5 first:border-t-0 pt-1 first:pt-0",children:[x.jsx("span",{className:"text-[9px] text-fg-dim uppercase tracking-wide px-0.5 mb-0.5",children:e}),t]})}function La(){var r;const e=q(),t=q(n=>n.qualitySettings),o=q(n=>n.loadedDefinition),a=q(n=>n.exportFormat)==="vdb",s=!!((r=o==null?void 0:o.shader.capabilities)!=null&&r.has("estimator:cutting-plane"));return x.jsx(nt,{label:"Pipeline",defaultOpen:!0,children:x.jsxs("div",{className:"flex flex-col gap-1",children:[x.jsxs(Ke,{label:"Quality",children:[x.jsx(Me,{label:"Estimator",value:t.estimator,options:[{label:"Analytic (Log)",value:0},{label:"Linear (Fold 1.0)",value:1},{label:"Pseudo (Raw)",value:2},{label:"Dampened",value:3},{label:"Linear (Fold 2.0)",value:4},{label:"Cutting Plane",value:5,disabled:!s}],onChange:n=>e.updateQuality("estimator",n)}),x.jsx(Me,{label:"Distance Metric",value:t.distanceMetric,options:[{label:"Euclidean (Sphere)",value:0},{label:"Chebyshev (Box)",value:1},{label:"Manhattan (Diamond)",value:2},{label:"Minkowski 4 (Rounded)",value:3}],onChange:n=>e.updateQuality("distanceMetric",n)}),x.jsx(De,{label:"Surface Threshold",value:t.surfaceThreshold,onChange:n=>e.updateQuality("surfaceThreshold",n),min:0,max:2,step:.001,variant:"full"}),x.jsx(De,{label:"Fudge Factor",value:t.fudgeFactor,onChange:n=>e.updateQuality("fudgeFactor",n),min:.01,max:1,step:.01,variant:"full"}),x.jsx(De,{label:"Ray Detail",value:t.detail,onChange:n=>e.updateQuality("detail",n),min:.1,max:10,step:.1,variant:"full"}),x.jsx(De,{label:"Pixel Threshold",value:t.pixelThreshold,onChange:n=>e.updateQuality("pixelThreshold",n),min:.1,max:2,step:.01,variant:"full"})]}),x.jsxs(Ke,{label:"SDF",children:[x.jsxs("div",{className:"flex items-end gap-1",children:[x.jsx("div",{className:"flex-1",children:x.jsx(Me,{label:"Resolution",value:[32,64,128,256,384,512,768,1024,1536,2048,3072,4096].includes(e.resolution)?e.resolution:"custom",options:[...[32,64,128,256,384,512,768,1024,1536,2048,3072,4096].map(n=>({label:`${n}³`,value:n})),...[32,64,128,256,384,512,768,1024,1536,2048,3072,4096].includes(e.resolution)?[]:[{label:`${e.resolution}³ (custom)`,value:e.resolution}]],onChange:n=>{typeof n=="number"&&e.setResolution(n)}})}),x.jsx("input",{type:"number",min:16,max:8192,step:1,value:e.resolution,onChange:n=>{const i=Math.max(16,Math.min(8192,parseInt(n.target.value)||512));e.setResolution(i)},className:"w-[60px] h-[26px] bg-surface-header border border-line/20 rounded text-[11px] text-fg-secondary text-center font-mono",title:"Custom resolution (16–8192)"})]}),x.jsx(Me,{label:"DE Samples",value:e.deSamples,options:[{label:"1",value:1},{label:"2³ = 8",value:2},{label:"3³ = 27",value:3},{label:"4³ = 64",value:4}],onChange:e.setDeSamples}),x.jsx(Me,{label:"Z Sub-slices",value:e.zSubSlices,options:[1,2,4,8,16].map(n=>({label:n===1?"off":String(n),value:n})),onChange:e.setZSubSlices}),!a&&x.jsx(Me,{label:"DE Type",value:e.deType,options:[{label:"Auto",value:"auto"},{label:"Power",value:"power"},{label:"IFS",value:"ifs"}],onChange:e.setDeType})]}),!a&&x.jsxs(x.Fragment,{children:[x.jsxs(Ke,{label:"Filter",children:[x.jsx(Me,{label:"Min Feature",value:e.minFeature,options:[{label:"Auto",value:"auto"},{label:"Off",value:"off"},{label:"1x voxel",value:"1"},{label:"1.5x",value:"1.5"},{label:"2x",value:"2"},{label:"3x",value:"3"},{label:"5x",value:"5"}],onChange:e.setMinFeature}),x.jsx(Me,{label:"Cavity Fill",value:e.cavityFill,options:[{label:"Off",value:"off"},{label:"Dilate 1",value:"1"},{label:"Dilate 2",value:"2"},{label:"Dilate 4",value:"4"},{label:"Dilate 8",value:"8"},{label:"Dilate 16",value:"16"},{label:"Escape Test",value:"escape"}],onChange:e.setCavityFill}),x.jsx(De,{label:"Closing",value:e.closingRadius,onChange:e.setClosingRadius,min:0,max:20,step:.5,variant:"full"})]}),x.jsxs(Ke,{label:"Newton",children:[x.jsx(Vt,{label:"Newton Projection",value:e.newton,onChange:e.setNewton}),x.jsx(Me,{label:"Steps",value:e.newtonSteps,options:[2,4,6,8,12,16].map(n=>({label:String(n),value:n})),onChange:e.setNewtonSteps,disabled:!e.newton})]}),x.jsxs(Ke,{label:"Smooth",children:[x.jsx(De,{label:"Passes",value:e.smoothPasses,onChange:e.setSmoothPasses,min:0,max:50,step:1,variant:"full"}),x.jsx(Me,{label:"Lambda",value:e.smoothLambda,options:[{label:"0.3 (gentle)",value:.3},{label:"0.5 (standard)",value:.5},{label:"0.7 (strong)",value:.7}],onChange:e.setSmoothLambda})]}),x.jsxs(Ke,{label:"Color",children:[x.jsx(Me,{label:"Samples",value:e.colorSamples,options:[1,4,8,16,32,64,128,256].map(n=>({label:n===1?"off":String(n),value:n})),onChange:e.setColorSamples}),x.jsx(Me,{label:"Jitter Radius",value:e.colorJitter,options:[.25,.5,1,2].map(n=>({label:`${n}x`,value:n})),onChange:e.setColorJitter})]})]})]})})}const Yt=`
void sphereFold(inout vec3 z, inout float dz, float minR, float fixedR) {
    float r2 = max(dot(z,z), 1.0e-9);
    float minR2 = max(minR * minR, 1.0e-9);
    float fixedR2 = max(fixedR * fixedR, 1.0e-9);
    float k = clamp(fixedR2 / r2, 1.0, fixedR2 / minR2);
    z *= k; dz *= k;
}`,Kt=`
void boxFold(inout vec3 z, inout float dz, float foldLimit) {
    z = clamp(z, -foldLimit, foldLimit) * 2.0 - z;
}`;function zo(e){return`
vec3 ${e}mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 ${e}mod289v4(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 ${e}permute(vec4 x) { return ${e}mod289v4(((x*34.0)+1.0)*x); }
vec4 ${e}taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = ${e}mod289v3(i);
  vec4 p = ${e}permute(${e}permute(${e}permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x2_ = x_ * ns.x + ns.yyyy;
  vec4 y2_ = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x2_) - abs(y2_);
  vec4 b0 = vec4(x2_.xy, y2_.xy);
  vec4 b1 = vec4(x2_.zw, y2_.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = ${e}taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`}const rt=`
uniform float uParamA, uParamB, uParamC, uParamD, uParamE, uParamF;
uniform vec2  uVec2A, uVec2B, uVec2C;
uniform vec3  uVec3A, uVec3B, uVec3C;
uniform vec4  uVec4A, uVec4B, uVec4C;
uniform vec3  uJulia;
uniform float uJuliaMode;
uniform float uEscapeThresh;
uniform float uDeBailout;
uniform float uDistanceMetric;
#define uIterations float(uIters)
`,wt=`
// --- Helper functions for mesh export formulas ---
${Yt}
${Kt}

float getLength(vec3 p) { return length(p); }

void applyPreRotation(inout vec3 p) {}
void applyPostRotation(inout vec3 p) {}
void applyWorldRotation(inout vec3 p) {}

// Shared transforms (Rodrigues rotation, twist)
${xa}

// Simplex noise (Stefan Gustavson)
${zo("_")}
`,Bo=`
#define PI 3.14159265
#define TAU 6.28318530
#define INV_TAU 0.15915494
#define INV_PI  0.31830989
const float phi = 1.61803398875;
`,Da=`
vec3 InverseACESFilm(vec3 x) {
    float a = 2.51; float b = 0.03; float c = 2.43; float d = 0.59; float e = 0.14;
    vec3 y = clamp(x, 0.0, 0.99);
    vec3 A = c * y - a; vec3 B = d * y - b; vec3 C = e * y;
    vec3 D = sqrt(max(vec3(0.0), B*B - 4.0*A*C));
    return (-B - D) / (2.0 * A);
}

// Applies Color Profile to Texture Lookup
// 0=sRGB, 1=Linear, 2=ACES
vec3 applyTextureProfile(vec3 col, float mode) {
    switch(int(mode + 0.1)) {
    case 0: return pow(max(col, vec3(0.0)), vec3(2.2)); // sRGB -> Linear
    case 2: return InverseACESFilm(col);                 // ACES Inverse -> Linear
    default: return col;                                  // Linear (Pass-through)
    }
}
`,_a=e=>`
// Constants
${Bo}
#define MAX_DIST 10000.0
#define MISS_DIST 1000.0            // Far sentinel for missed rays — d > MISS_DIST means no geometry hit; must be < MAX_DIST
#define BOUNDING_RADIUS 400.0
#define PRECISION_RATIO_HIGH 5.0e-7 // ~0.5 ppm — float precision floor, scales with distance from fractal origin
#define PRECISION_RATIO_LOW  1.0e-5 // ~10 ppm — low precision / mobile float floor
#define GGX_EPSILON 1.0e-20         // GGX denominator safety: guards only the literal 0/0 (a² = 0 at the peak). It must stay far below the PEAK denominator π·(a²)², which is ~2e-11 at the path tracer's minimum roughness 0.04 (a² = r⁴ = 2.6e-6). 1e-7 (until 2026-12-17) was 5000× that: it crushed every GGX peak below roughness ~0.12 — highlights of lights on smooth surfaces, and the path tracer's BSDF pdf, which then lost the sun's mirror reflection to MIS (PT Lab).
#define DIR_LIGHT_DIST 100.0        // Directional light distance proxy — larger than BOUNDING_RADIUS, treated as infinite

// --- RANDOM FUNCTIONS ---
// Interleaved Gradient Noise (Jimenez 2014, "Next Generation Post Processing in Call of Duty")
float ign_noise(vec2 uv) {
    vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
    return fract(magic.z * fract(dot(uv, magic.xy)));
}

// Hash without sine — Dave Hoskins (shadertoy.com/view/4djSRW)
float hash21(vec2 p) {
    vec3 p3  = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// --- PRECISION MATH HELPER ---
// Reconstructs the absolute fractal space position from the split-precision context.
// p_fractal = (ctx.pos + ctx.originLow) + ctx.originHigh
vec3 applyPrecisionOffset(vec3 localPos, vec3 low, vec3 high) {
    return (localPos + low) + high;
}

vec4 textureLod0(sampler2D tex, vec2 uv) {
    #if __VERSION__ >= 300
        return textureLod(tex, uv, 0.0);
    #else
        #ifdef GL_EXT_shader_texture_lod
            return texture2DLodEXT(tex, uv, 0.0);
        #else
            return texture2D(tex, uv, -16.0);
        #endif
    #endif
}

// Distance metric: 0=Euclidean, 1=Chebyshev, 2=Manhattan, 3=Quartic
float getLength(vec3 p) {
    float m = uDistanceMetric;
    if (m < 0.5) return length(p);                                     // Euclidean
    if (m < 1.5) return max(abs(p.x), max(abs(p.y), abs(p.z)));       // Chebyshev (L∞)
    if (m < 2.5) return (abs(p.x) + abs(p.y) + abs(p.z)) * 0.57735;  // Manhattan (L1), scaled by 1/√3 to approximate Euclidean magnitude
    vec3 p2 = p*p; vec3 p4 = p2*p2;
    return pow(dot(p4, vec3(1.0)), 0.25);                              // Quartic (L4)
}

#ifdef LAYER3_ENABLED
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
// Perlin's fast approximation: taylorInvSqrt(r) ≈ 1/sqrt(r) for r∈[0.5,2.0]
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

// 3D Simplex noise — Stefan Gustavson (github.com/stegu/webgl-noise)
float snoise(vec3 v) {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 = v - i + dot(i, C.xxx) ;
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
  float n_ = 0.142857142857;  // 1/7 — gradient grid scale
  vec3  ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  // 49 = 7×7 gradient cell wrap
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );              // 7 gradient cells per axis
  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );  // 42.0 = Perlin's empirical normalization to [-1,1]
}
#endif // LAYER3_ENABLED

${Da}
${Yt}
${Kt}

vec2 intersectSphere(vec3 ro, vec3 rd, float r) {
    float b = dot(ro, rd); float c = dot(ro, ro) - r * r;
    float h = b * b - c; if (h < 0.0) return vec2(1.0, 0.0);
    h = sqrt(h); return vec2(-b - h, -b + h);
}

${e?`
    // Kernel Capability: 3-Stage Rotation (Branchless)
    // CPU sends identity mat3 when angles are zero → p = I*p = p, no branch needed.
    // Pre:   inside loop, before formula
    // Post:  inside loop, after formula
    // World: outside loop, applied to p before iteration

    void applyPreRotation(inout vec3 p) {
        p = uPreRotMatrix * p;
    }

    void applyPostRotation(inout vec3 p) {
        p = uPostRotMatrix * p;
    }

    void applyWorldRotation(inout vec3 p) {
        p = uWorldRotMatrix * p;
    }
    `:`
    // Kernel Optimization: No Rotation Code
    void applyPreRotation(inout vec3 p) {}
    void applyPostRotation(inout vec3 p) {}
    void applyWorldRotation(inout vec3 p) {}
    `}

`,Ct=`
// --- Cutting-plane DE accumulators (engine-provided) ---
float cp_dmin;
float cp_scale;
float cp_trap;
`;function Zt(e){if(e.shader.getDist)return"custom";const t=e.shader.function+" "+e.shader.loopBody+" "+(e.shader.preamble||"");return/boxFold|sphereFold/.test(t)||/dr\s*=\s*dr\s*\*\s*\w/.test(t)&&!/pow\s*\(/.test(t)||/abs\s*\(\s*z/.test(t)&&/dr\s*[\*=]/.test(t)&&!/pow\s*\(/.test(t)?"ifs":"power"}function Oo(e){return e.deType!=="auto"?e.deType:Zt(e.definition)}function No(e){return e.shader.getDist?`
vec2 _getDistCustom(float r, float safeDr, float iter, vec4 z) {
  float dr = safeDr;
  ${e.shader.getDist}
}
`:""}function ho(e,t=!1){return e>4.5&&!t&&(e=1),e<.5?`float logR2 = log2(r * r);
    return 0.17328679 * logR2 * r / safeDr;`:e<1.5?"return (r - 1.0) / safeDr;":e<2.5?"return r / safeDr;":e<3.5?`float logR2 = log2(r * r);
    return 0.34657359 * logR2 * r / (safeDr + 8.0);`:e<4.5?"return (r - 2.0) / safeDr;":"return abs(cp_dmin);"}function Uo(e,t,o,a,s=!1){const r=a!==void 0&&a>4.5&&s;if(t&&!r)return e==="ifs"?`return _getDistCustom(r, safeDr, iter, z).x - ${o};`:"return _getDistCustom(r, safeDr, iter, z).x;";if(a!==void 0&&a>0){const n=ho(a,s);if(a>=.5&&a<1.5||a>=3.5){const i=n.split(`
`),l=i[i.length-1];return i[i.length-1]=l.replace(/;$/,` - ${o};`),i.join(`
`)}if(e!=="ifs")return`if (r > 2.0) { ${n} }
    return -1.0;`}return e==="power"?`// Power fractals: orbit must escape (r > 2) for valid DE.
    // Non-escaped = interior sentinel.
    if (r > 2.0) { ${ho(0)} }
    return -1.0;`:`return (r - 1.0) / safeDr - ${o};`}function Et(e){const t=e.shader,o=`${t.preamble??""}
${t.function}
${t.loopInit??""}
${t.loopBody}
${t.getDist??""}`,a=[...new Set(o.match(/\bu(?:Ws\d(?:Param[A-F]|Vec[234][A-C])|Weave(?:Enabled|Interval\d|StartIter\d|Beats\d))\b/g)??[])];if(a.length===0)return"";const s=r=>/Vec2/.test(r)?"vec2":/Vec3/.test(r)?"vec3":/Vec4/.test(r)?"vec4":"float";return a.map(r=>`uniform ${s(r)} ${r};`).join(`
`)+`
`}function Ye(e){return ba(e,void 0,"estimator:cutting-plane")}function Tt(e,t){return`  vec4 z = vec4(pos, 0.0);
  vec4 c = mix(z, vec4(uJulia, uParamA), step(0.5, uJuliaMode));
  float dr = 1.0;
  float trap = 1e10;
  float iter = 0.0;
  ${Ye(e)?"cp_dmin = -1e10; cp_scale = 1.0; cp_trap = 1e10;":""}
  ${e.shader.loopInit||""}

  for (int i = 0; i < 100; i++) {
    if (i >= ${t}) break;
    float r2 = dot(z.xyz, z.xyz);
    if (r2 > 1e4) break;
    ${e.shader.loopBody}
    iter += 1.0;
  }`}const tt=`#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID & 1) * 2 - 1, (gl_VertexID >> 1) * 2 - 1);
  gl_Position = vec4(p, 0, 1);
}`;function ka(e){const t=e.definition;return`#version 300 es
precision highp float;
uniform float uZ;
uniform float uPower;
uniform int   uIters;
uniform float uInvRes;
uniform vec2  uTileOffset;
uniform vec3  uBoundsMin;
uniform float uBoundsRange;
${rt}
${Et(t)}
out vec4 fragColor;

${wt}

${Ye(t)?Ct:""}
${t.shader.preamble||""}

${t.shader.function}

void main() {
  vec3 pos = vec3(
    (gl_FragCoord.x + uTileOffset.x) * uInvRes * uBoundsRange + uBoundsMin.x,
    (gl_FragCoord.y + uTileOffset.y) * uInvRes * uBoundsRange + uBoundsMin.y,
    uZ * uBoundsRange + uBoundsMin.z
  );

${Tt(t,"uIters")}

  float r2 = dot(z.xyz, z.xyz);
  // 1.0 = interior (did not escape), 0.0 = exterior
  fragColor = vec4(r2 < 1e4 ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}`}function Ia(e){const t=e.definition,o=Oo(e),a=No(t),s=Uo(o,!!t.shader.getDist,"uVoxelSize * 0.5",e.estimator,Ye(t));return`#version 300 es
precision highp float;
uniform sampler2D uPositions;
uniform float uPower;
uniform int   uIters;
uniform float uVoxelSize;
uniform int   uNewtonSteps;
${rt}
${Et(t)}

layout(location = 0) out vec4 outPosition;
layout(location = 1) out vec4 outNormal;

${wt}

${Ye(t)?Ct:""}
${t.shader.preamble||""}

// --- Formula function ---
${t.shader.function}

${a}
float formulaDE(vec3 pos) {
${Tt(t,"uIters")}

  float r = length(z.xyz);
  float safeDr = max(abs(dr), 1e-10);
  ${s}
}

vec3 sdfGradient(vec3 p) {
  float h = 1e-5;
  float gx = formulaDE(p + vec3(h,0,0)) - formulaDE(p - vec3(h,0,0));
  float gy = formulaDE(p + vec3(0,h,0)) - formulaDE(p - vec3(0,h,0));
  float gz = formulaDE(p + vec3(0,0,h)) - formulaDE(p - vec3(0,0,h));
  float len = length(vec3(gx, gy, gz));
  if (len < 1e-12) return vec3(0.0, 1.0, 0.0);
  return vec3(gx, gy, gz) / len;
}

void main() {
  ivec2 coord = ivec2(gl_FragCoord.xy);
  vec4 pd = texelFetch(uPositions, coord, 0);
  vec3 pos = pd.xyz;

  if (pd.w < 0.5) {
    outPosition = vec4(pos, 0.0);
    outNormal = vec4(0.0, 1.0, 0.0, 0.0);
    return;
  }

  vec3 orig = pos;
  float prevAbsD = 1e10;
  float maxDist = uVoxelSize * 2.0;

  for (int i = 0; i < 8; i++) {
    if (i >= uNewtonSteps) break;
    float d = formulaDE(pos);
    float absD = abs(d);
    if (absD < 1e-7) break;
    if (absD > prevAbsD * 1.5) break;
    prevAbsD = absD;

    vec3 g = sdfGradient(pos);
    vec3 newPos = pos - d * g;
    if (length(newPos - orig) > maxDist) break;
    pos = newPos;
  }

  vec3 n = sdfGradient(pos);
  outPosition = vec4(pos, 1.0);
  outNormal = vec4(n, 0.0);
}`}function jo(e){const t=e.definition;return`#version 300 es
// GMT mesh-color ${Date.now()}
precision highp float;
uniform sampler2D uPositions;
uniform float uPower;
uniform int uIters;
uniform int uWidth;
uniform vec3 uJitterOffset;
${rt}
${Et(t)}
out vec4 fragColor;

${wt}

${Ye(t)?Ct:""}
${t.shader.preamble||""}

// --- Formula function ---
${t.shader.function}

void main() {
  ivec2 coord = ivec2(gl_FragCoord.xy);
  vec4 pd = texelFetch(uPositions, coord, 0);
  vec3 pos = pd.xyz + uJitterOffset;
  if (pd.w < 0.5) { fragColor = vec4(0.5, 0.5, 0.5, 1.0); return; }

${Tt(t,"uIters")}

  float t = log(max(1e-5, trap)) * -0.3;
  t = fract(t * 1.5 + 0.1);
  vec3 c1 = vec3(0.02, 0.01, 0.08);
  vec3 c2 = vec3(0.8, 0.2, 0.05);
  vec3 c3 = vec3(1.0, 0.85, 0.4);
  vec3 c4 = vec3(0.95, 0.95, 1.0);
  vec3 col;
  if (t < 0.33) col = mix(c1, c2, t / 0.33);
  else if (t < 0.66) col = mix(c2, c3, (t - 0.33) / 0.33);
  else col = mix(c3, c4, (t - 0.66) / 0.34);
  col = pow(col, vec3(0.8));
  fragColor = vec4(col, 1.0);
}`}function za(e){const t=e.definition,o=Oo(e),a=No(t),s=o==="ifs"?"0.0":"0.001",r=Uo(o,!!t.shader.getDist,s,e.estimator,Ye(t));return`#version 300 es
// GMT mesh-preview ${Date.now()}
precision highp float;
uniform float uPower;
uniform int   uIters;
uniform vec2  uResolution;
uniform vec3  uCamPos;
uniform vec3  uCamTarget;
uniform vec3  uCamRight;
uniform float uFov;
uniform float uFudgeFactor;
uniform float uDetail;
uniform float uPixelThreshold;
uniform float uClipBounds;
uniform vec3  uBoundsMin;
uniform vec3  uBoundsMax;
${rt}
${Et(t)}
out vec4 fragColor;

${wt}

${Ye(t)?Ct:""}
${t.shader.preamble||""}

${t.shader.function}

${a}
float formulaDE(vec3 pos, float power, int iters) {
${Tt(t,"iters")}

  float r = length(z.xyz);
  float safeDr = max(abs(dr), 1e-10);
  ${r}
}

float DE(vec3 p) { return formulaDE(p, uPower, uIters); }

vec3 calcNormal(vec3 p) {
  float h = 0.0005;
  return normalize(vec3(
    DE(p+vec3(h,0,0))-DE(p-vec3(h,0,0)),
    DE(p+vec3(0,h,0))-DE(p-vec3(0,h,0)),
    DE(p+vec3(0,0,h))-DE(p-vec3(0,0,h))
  ));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  vec3 fwd = normalize(uCamTarget - uCamPos);
  vec3 right = uCamRight;
  vec3 up = cross(right, fwd);
  // Orthographic: parallel rays, offset origin
  vec3 ro = uCamPos + right * uv.x * uFov + up * uv.y * uFov;
  vec3 rd = fwd;

  // Quality-aware raymarching
  float fudge = uFudgeFactor;
  float hitThreshold = 0.0002 * uPixelThreshold / max(uDetail, 0.1);

  float t = 0.0;
  bool hit = false;
  for (int i = 0; i < 400; i++) {
    float d = DE(ro + rd * t);
    if (d < hitThreshold) { hit = true; break; }
    t += max(d, 1e-6) * fudge;
    if (t > 20.0) break;
  }

  if (!hit) {
    fragColor = vec4(0.06, 0.06, 0.06, 1.0);
    return;
  }

  vec3 p = ro + rd * t;

  // Clip outside bounding box when enabled
  if (uClipBounds > 0.5) {
    if (any(lessThan(p, uBoundsMin)) || any(greaterThan(p, uBoundsMax))) {
      fragColor = vec4(0.06, 0.06, 0.06, 1.0);
      return;
    }
  }

  vec3 n = calcNormal(p);
  vec3 light = normalize(vec3(0.6, 0.8, -0.5));
  float diff = max(dot(n, light), 0.0);
  float amb = 0.15;
  float ao = 1.0;
  for (int i = 1; i <= 5; i++) {
    float fi = float(i) * 0.04;
    ao -= (fi - DE(p + n * fi)) * (1.0 / pow(2.0, float(i)));
  }
  ao = clamp(ao, 0.0, 1.0);
  vec3 col = vec3(0.7, 0.75, 0.8) * (amb + diff * 0.85) * ao;
  col = pow(col, vec3(0.45));
  fragColor = vec4(col, 1.0);
}`}const Ba=["ParamA","ParamB","ParamC","ParamD","ParamE","ParamF","Vec2A","Vec2B","Vec2C","Vec3A","Vec3B","Vec3C","Vec4A","Vec4B","Vec4C"],Oa=[...Array.from({length:6},(e,t)=>Ba.map(o=>`uWs${t}${o}`)).flat(),"uWeaveEnabled",...Array.from({length:5},(e,t)=>[`uWeaveInterval${t+1}`,`uWeaveStartIter${t+1}`,`uWeaveBeats${t+1}`]).flat()],Ze=["uParamA","uParamB","uParamC","uParamD","uParamE","uParamF","uVec2A","uVec2B","uVec2C","uVec3A","uVec3B","uVec3C","uVec4A","uVec4B","uVec4C","uJulia","uJuliaMode","uEscapeThresh","uDeBailout","uDistanceMetric",...Oa,"uFudgeFactor","uDetail","uPixelThreshold","uSurfaceThreshold","uClipBounds","uBoundsMin","uBoundsMax"];ya();const Go=[{name:he.Time,type:"float",default:0},{name:he.FrameCount,type:"int",default:0},{name:he.Resolution,type:"vec2",default:new Ee(100,100)},{name:he.SceneOffsetHigh,type:"vec3",default:new He},{name:he.SceneOffsetLow,type:"vec3",default:new He},{name:he.CameraPosition,type:"vec3",default:new He},{name:he.CamBasisX,type:"vec3",default:new He},{name:he.CamBasisY,type:"vec3",default:new He},{name:he.CamForward,type:"vec3",default:new He},{name:he.RegionMin,type:"vec2",default:new Ee(0,0)},{name:he.RegionMax,type:"vec2",default:new Ee(1,1)},{name:he.ImageTileOrigin,type:"vec2",default:new Ee(0,0)},{name:he.ImageTileSize,type:"vec2",default:new Ee(1,1)},{name:he.FullOutputResolution,type:"vec2",default:new Ee(100,100)},{name:he.TilePixelOrigin,type:"vec2",default:new Ee(0,0)},{name:he.HistoryTexture,type:"sampler2D",default:null},{name:he.BlendFactor,type:"float",default:1},{name:he.Jitter,type:"vec2",default:new Ee(0,0)},{name:he.BlueNoiseTexture,type:"sampler2D",default:null},{name:he.BlueNoiseResolution,type:"vec2",default:new Ee(128,128)},{name:he.HistogramLayer,type:"int",default:0},{name:he.InternalScale,type:"float",default:1},{name:he.PixelSizeBase,type:"float",default:.01,comment:"CPU: length(uCamBasisY)/resolution.y*2, avoids per-fragment sqrt"},{name:he.OutputPass,type:"float",default:0,comment:"0=beauty, 1=alpha, 2=depth"},{name:he.DepthMin,type:"float",default:0},{name:he.DepthMax,type:"float",default:5},{name:he.PreRotMatrix,type:"mat3",default:new ze},{name:he.PostRotMatrix,type:"mat3",default:new ze},{name:he.WorldRotMatrix,type:"mat3",default:new ze},{name:he.EnvRotationMatrix,type:"mat3",default:new ze},{name:he.FogColorLinear,type:"vec3",default:new He(0,0,0),comment:"CPU: InverseACESFilm(uFogColor)"},{name:"uMb3dRotM0",type:"mat3",default:new ze},{name:"uMb3dRotM1",type:"mat3",default:new ze},{name:"uMb3dRotM2",type:"mat3",default:new ze},{name:"uMb3dRotM3",type:"mat3",default:new ze},{name:"uMb3dRotM4",type:"mat3",default:new ze},{name:"uMb3dRotM5",type:"mat3",default:new ze},{name:"uMb3dRotSC0",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRotSC1",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRotSC2",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRotSC3",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRotSC4",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRotSC5",type:"vec2",default:new Ee(0,1)},{name:"uMb3dRot4D0",type:"mat4",default:new co},{name:"uMb3dRot4D1",type:"mat4",default:new co}],Jt=_o.getUniformDefinitions(),Na=new Set(Go.map(e=>e.name)),mo=Jt.filter(e=>Na.has(e.name)).map(e=>e.name);if(mo.length>0)throw new Error(`[UniformSchema] Feature uniform(s) shadow base schema: ${mo.join(", ")}. Rename in the feature def (themed prefix: uPT*/uLight*/uModular*) or remove the base entry.`);const po=new Set,Ht=[];for(const e of Jt)po.has(e.name)?Ht.push(e.name):po.add(e.name);if(Ht.length>0)throw new Error(`[UniformSchema] Two features declare the same uniform: ${Ht.join(", ")}. Rename one (themed prefix convention: uPT*/uLight*/uModular*).`);const Ua=[...Go,...Jt],ja=()=>{let e=`precision highp float;
precision highp int;

`;return Ua.forEach(t=>{t.backingOnly||(t.arraySize?e+=`uniform ${t.type} ${t.name}[${t.arraySize}];
`:e+=`uniform ${t.type} ${t.name};
`)}),e+=`
in vec2 vUv;
`,e},Ga=ja(),vo=(e,t,o={})=>{const{loopInit:a="",perIterInject:s="",distOverrideInit:r="",distOverrideInLoopFull:n="",distOverrideInLoopGeom:i="",distOverridePostFull:l="",distOverridePostGeom:m="",postMapCode:p="",postDistCode:u="",kernel:d={},is4D:g=!1}=o,b=!!d.numericDE,y=g?"length(z)":"getLength(z.xyz)",v=g?"dot(z, z)":"dot(z.xyz, z.xyz)",E=b?`
// numFootprint(p): the local view footprint at p — pixel-size × camera distance
// (perspective) or constant (ortho), the same geometric scale trace.ts uses for its hit
// threshold but WITHOUT the uPixelThreshold / uDetail quality factors. Zoom-invariant,
// quality-param-free basis for the auto probe + the DE floor (cause C). @see docs/adr/0085.
float numFootprint(vec3 p) {
    bool ortho = (uCamType > 0.5 && uCamType < 1.5);
    float fp = ortho ? uPixelSizeBase : uPixelSizeBase * length(p - uCameraPosition);
    return max(fp, 1.0e-7);
}

// numProbe(p, epsScale): MB3D's mctDEoffset (≈ StepWidth-scaled 4-point probe), mapped to GMT
// — the view footprint supplies the probe scale (zoom-scaled, quality-param-free), capped at
// 0.004 near the camera (MB3D's Min(msDEstop·0.1, 0.004)) and floored so the ΔRout finite
// difference stays float32-resolvable. epsScale widens it for shadows/AO (2.5×). The DE is
// probe-INVARIANT in magnitude (the probe cancels), so this never needs per-scene retuning
// (cause C) — the magnitude knob is uNumDEeps (the dDEscale). @see docs/adr/0085.
float numProbe(vec3 p, float epsScale) {
    return max(min(numFootprint(p), 0.004) * epsScale, 1.0e-5);
}

// centerCount(p): run the orbit with the NORMAL bailout; return the completed-iteration count
// at which the CENTER escaped (capped at uIterations) — MB3D's ItResultI (Calc.pas:473). This
// is the FIXED count every perturbed sample then re-runs, which makes the differenced Rout a
// SMOOTH function of the seed (no per-sample escape-iteration jump → cause A). Does NOT touch
// the colouring globals. @see docs/adr/0085.
int centerCount(vec3 p) {
    vec3 p_fractal = applyPrecisionOffset(p, uSceneOffsetLow, uSceneOffsetHigh);
    applyWorldRotation(p_fractal);

    vec4 z = vec4(p_fractal, uParamB);
    vec4 c = mix(z, vec4(uJulia, uParamA), step(0.5, uJuliaMode));

    float dr = 1.0;
    float trap = 1e10;
    float iter = 0.0;

    ${r}
    ${a}

    float bailout = max(uDeBailout, 1.0);

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= int(uIterations)) break;

        ${s}

        // --- Main Formula ---
            applyPreRotation(z.xyz);

            #ifndef SKIP_PRE_BAILOUT
            if (dot(z.xyz, z.xyz) > bailout) return i;   // escaped before iteration i
            #endif

            ${e}

            applyPostRotation(z.xyz);

        iter += 1.0;

        if (dr > 1.0e10 || dot(z.xyz, z.xyz) > bailout) return i + 1;

        ${i}
    }

    return int(uIterations);
}

// iterateLogRadius(p, fixedIters): the SAME orbit body run a FIXED count, returning ln(Rout)
// (log of the final radius²). The per-sample early-escape break is REMOVED; the ITERATION COUNT
// is the real terminator, with only a float32 OVERFLOW guard (dot > 1e30). We return the LOG,
// not Rout, and difference the log downstream: differencing ln(Rout) is the float32-robust
// equivalent of MB3D's raw-Rout difference (the huge Rout cancels — see the block comment above),
// and it never saturates. The old min(dot, cap) form clamped fast/high-power escapers to an
// identical cap → g=0 → DE explosion → black scene (fixed here). ln compresses any magnitude to
// ≤ ln(1e30)=69, so distinct taps stay distinct. @see docs/adr/0085.
float iterateLogRadius(vec3 p, int fixedIters) {
    vec3 p_fractal = applyPrecisionOffset(p, uSceneOffsetLow, uSceneOffsetHigh);
    applyWorldRotation(p_fractal);

    vec4 z = vec4(p_fractal, uParamB);
    vec4 c = mix(z, vec4(uJulia, uParamA), step(0.5, uJuliaMode));

    float dr = 1.0;
    float trap = 1e10;
    float iter = 0.0;

    ${r}
    ${a}

    float ovf = 1.0e30;   // float32 overflow guard (well below FLT_MAX; log compresses it to ≤69)

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= fixedIters) break;

        ${s}

        // --- Main Formula ---
            applyPreRotation(z.xyz);

            ${e}

            applyPostRotation(z.xyz);

        iter += 1.0;

        if (dot(z.xyz, z.xyz) > ovf) break;   // overflow guard (count is the terminator)

        ${i}
    }

    // ln(Rout). Tiny lower bound keeps the gradient alive for BOUNDED/IFS orbits (Rout∈(0,1) →
    // ln<0 → DE<0 → floored, matching MB3D's bufRout·ln(bufRout)<0 → floor). @see docs/adr/0085.
    return log(clamp(dot(z.xyz, z.xyz), 1.0e-12, ovf));
}

// numericDistance(p, epsScale): MB3D CalcDEnoADE estimate (Calc.pas:503), float32-robust LOG
// reformulation. The center sets the count; the 3 axis-perturbed samples re-run that SAME count;
// difference ln(Rout). DE = L0·dDEscale·e / (√ΣΔ(ln Rout)² + e·0.06), floored at 0.25× the HIT
// THRESHOLD (see below), where L0 = ln(R0). This equals MB3D's R0·ln(R0)·dDEscale/(√ΣΔRout²+off)
// with the huge R0 cancelled top-and-bottom — so it never saturates (the black-scene fix; the
// old raw-Rout form clamped fast escapers to g=0 → DE explosion → blank). uNumDEeps carries
// MB3D's dDEscale (per-scene magnitude). The probe e in the numerator makes the magnitude
// PROBE-INVARIANT (g = |Δln Rout| ∝ e and e·0.06 both scale with e, so e cancels) → e supplies
// world units, the probe never needs per-scene retuning, uNumDEeps is a pure magnitude knob.
// R0<1e-200 (MB3D d1em200 guard, Calc.pas:455) and bounded Rout<1 fall out naturally: ln→≤0 →
// de≤0 → floored. epsScale: map() passes 1.0 (sharp silhouette), mapDist() passes 2.5 (wider).
//
// THE FLOOR IS 0.25× GMT's HIT THRESHOLD, not 0.25× the raw footprint. MB3D floors at
// msDEstop·0.25 where msDEstop IS its hit threshold (a floored DE < msDEstop still registers a
// hit). GMT's hit threshold (trace.ts) is numFootprint·(uPixelThreshold/effectiveDetail) — a
// SMALLER fraction of the footprint. The original numFootprint·0.25 port therefore EXCEEDED the
// threshold whenever uPixelThreshold/effectiveDetail < 0.25 (e.g. the Mandelbulb preset's
// pixelThreshold=0.2 → threshold=fp·0.13 < floor=fp·0.25): the floored DE could never drop below
// the hit threshold → every ray missed → BLACK. Flooring at 0.25× the actual threshold restores
// MB3D's "floor sits a quarter below the hit distance" invariant at any quality setting. @see docs/adr/0085.
float numericDistance(vec3 p, float epsScale) {
    float fp = numFootprint(p);
    // GMT's hit threshold (mirror of trace.ts:204-208): footprint × pixelThreshold ÷ effectiveDetail.
    float effDetail = uDetail / max(uInternalScale, 1.0e-4);
    float hitThresh = fp * (uPixelThreshold / max(effDetail, 1.0e-4));
    float floorDE = hitThresh * 0.25;              // MB3D msDEstop·0.25, mapped to GMT's threshold
    int nC = centerCount(p);
    float L0 = iterateLogRadius(p, nC);            // ln(R0)
    float e = numProbe(p, epsScale);
    float dLx = iterateLogRadius(p + vec3(e, 0.0, 0.0), nC) - L0;
    float dLy = iterateLogRadius(p + vec3(0.0, e, 0.0), nC) - L0;
    float dLz = iterateLogRadius(p + vec3(0.0, 0.0, e), nC) - L0;
    float g = sqrt(dLx * dLx + dLy * dLy + dLz * dLz);
    float de = L0 * uNumDEeps * e / (g + e * 0.06);
    return max(de, floorDE);
}

// Surface normal for the numeric estimator = the fixed-iteration ln(Rout) gradient direction.
// Finite-differencing the numeric DE (which is ITSELF a finite difference) gives difference-
// of-differences noise → flat/dark shading; the fixed-count ln(Rout) field is smooth (all taps
// share one count), so its gradient is a clean normal. After a FIXED count, points on the
// ESCAPING (outside) side reach a far larger Rout than bounded interior points → ln(Rout)
// increases OUTWARD → the outward normal is +∇ln(Rout) (same direction as +∇Rout since ln is
// monotonic, but robust: the raw-Rout gradient collapsed to zero for fast escapers). @see docs/adr/0085.
vec3 numericNormal(vec3 p, float eps) {
    // Probe a few× the pixel footprint eps GetNormal already computes — wide enough to stay
    // well-conditioned, narrow enough to keep real structure. eps SCALES with zoom
    // (≈pixelSize·dist) so it holds at deep zoom. CRITICAL: all six taps re-run the SAME shared
    // count nC — that shared count is what makes the field smooth (a per-tap count would
    // reintroduce the escape-iteration jump). CENTRAL differences on ln(Rout). @see docs/adr/0085.
    float e = max(eps * 3.0, 1.0e-7);
    int nC = centerCount(p);
    float Lxp = iterateLogRadius(p + vec3(e, 0.0, 0.0), nC);
    float Lxm = iterateLogRadius(p - vec3(e, 0.0, 0.0), nC);
    float Lyp = iterateLogRadius(p + vec3(0.0, e, 0.0), nC);
    float Lym = iterateLogRadius(p - vec3(0.0, e, 0.0), nC);
    float Lzp = iterateLogRadius(p + vec3(0.0, 0.0, e), nC);
    float Lzm = iterateLogRadius(p - vec3(0.0, 0.0, e), nC);
    vec3 grad = vec3(Lxp - Lxm, Lyp - Lym, Lzp - Lzm);
    if (dot(grad, grad) < 1.0e-20) return vec3(0.0, 1.0, 0.0);
    return normalize(grad);
}
`:"";return`
${t}
${E}

// --- CORE ESTIMATOR (Coloring & Geometry) ---
// Returns: vec4(distance, trap_distance, iteration_count, decomposition_angle)
vec4 map(vec3 p) {
    // 1. Apply Precision Offset
    vec3 p_fractal = applyPrecisionOffset(p, uSceneOffsetLow, uSceneOffsetHigh);

    applyWorldRotation(p_fractal);

    vec4 z = vec4(p_fractal, uParamB);
    vec4 c = mix(z, vec4(uJulia, uParamA), step(0.5, uJuliaMode));

    float dr = 1.0;
    float trap = 1e10;
    g_orbitTrap = vec4(1e10);
    g_geomTrap = 1e10;

    float iter = 0.0;
    float smoothIter = 0.0;

    float decomp = 0.0;
    float lastLength = 0.0;
    bool decompCaptured = false;

    // Color iteration limit: snapshot coloring state at boundary (branchless)
    vec4 savedOrbitTrap = vec4(1e10);
    float savedTrap = 1e10;
    float savedGeomTrap = 1e10;
    float savedIter = 0.0;

    ${r}
    ${a}

    bool escaped = false;
    // Absolute raymarch bailout (uDeBailout, default 100), decoupled from the
    // escape/coloring threshold. High = accurate analytic DE, sharp surfaces;
    // low = early bail that slices the fractal into shells (overstep artifacts
    // by design). When bailout < uEscapeThresh the decomp/potential capture
    // below never fires — accepted tradeoff for the slicing effect. Floored at
    // 1.0 so |z|² stays ≥ 1 (keeps log-based DEs well-defined).
    float bailout = max(uDeBailout, 1.0);

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= int(uIterations)) break;

        ${s}

        // --- Main Formula ---
            applyPreRotation(z.xyz);

            float r2_check = dot(z.xyz, z.xyz);

            if (!decompCaptured && r2_check > uEscapeThresh) {
                decomp = atan(z.y, z.x) * INV_TAU + 0.5;
                lastLength = sqrt(r2_check);
                decompCaptured = true;
            }

            // --- OPTIMIZATION: EARLY BAILOUT ---
            // Check if point has escaped BEFORE running expensive math (pow/sin/cos).
            // Some formulas (JuliaMorph) opt-out of this via define.
            #ifndef SKIP_PRE_BAILOUT
            if (r2_check > bailout) {
                escaped = true;
                break;
            }
            #endif

            ${e}

            applyPostRotation(z.xyz);

        // Count completed iterations. After uIterations runs iter == uIterations,
        // which matches Fragmentarium's n counter used in explicit getDist expressions.
        iter += 1.0;

        float r2 = dot(z.xyz, z.xyz);
        g_orbitTrap = min(g_orbitTrap, abs(vec4(z.xyz, r2)));

        // Geometric trap — accumulates here (post-formula, pre-snapshot) so
        // it shares z state + snapshot timing with g_orbitTrap above. The
        // older per-iter-inject position fired BEFORE the formula step and
        // its skip-iter-0 guard left savedGeomTrap at 1e10 for low
        // uColorIter, freezing the trap to a flat constant. Self-contained
        // formulas thread their own trap math through their inner loop and
        // gate this block off via SELF_CONTAINED_SDE (core_math.ts).
#if defined(TRAP_ENABLED) && !defined(SELF_CONTAINED_SDE)
        {
            vec3 _d = z.xyz - uTrapCenter;
            float _td;
            int _ts = int(uTrapShape + 0.1);
            if (_ts == 1)      _td = length(_d);
            else if (_ts == 2) _td = abs(length(_d) - uTrapRadius);
            else if (_ts == 3) _td = min(min(abs(_d.x), abs(_d.y)), abs(_d.z));
            else               _td = abs(dot(z.xyz, uTrapNormal) - uTrapOffset);
            g_geomTrap = min(g_geomTrap, _td);
        }
#endif

        // Color iteration snapshot. Direct if-assignment (rather than mix
        // with a 0/1 gate) lets fxc co-locate savedX with the running X
        // in the same register: with mix, savedX was both an operand and
        // a destination on every iter, forcing a separate live range.
        // Audit Tier 2 / compile #3.
        if (iter <= uColorIter) {
            savedOrbitTrap = g_orbitTrap;
            savedTrap      = trap;
            savedGeomTrap  = g_geomTrap;
            savedIter      = iter;
        }

        if (!decompCaptured && r2 > uEscapeThresh) {
            decomp = atan(z.y, z.x) * INV_TAU + 0.5;
            lastLength = sqrt(r2);
            decompCaptured = true;
        }

        if (dr > 1.0e10 || ${g?"dot(z, z)":"r2"} > bailout) {
            escaped = true;
            break;
        }

        ${n}
    }

    float r = ${y};
    float safeDr = max(abs(dr), 1.0e-10);

    if (!decompCaptured) {
        decomp = atan(z.y, z.x) * INV_TAU + 0.5;
        lastLength = r;
    }

    ${b?`float finalD = numericDistance(p, uNumDESmooth);
    smoothIter = iter;`:`vec2 distRes = getDist(r, safeDr, iter, z);

    float finalD = distRes.x;
    smoothIter = distRes.y;`}

    ${l}

    // Restore saved coloring state if color iteration limit was active
    // When uColorIter > 0, use the frozen snapshot; otherwise keep full-iteration values
    float useColorSnap = step(0.5, uColorIter);
    g_orbitTrap = mix(g_orbitTrap, savedOrbitTrap, useColorSnap);
    trap = mix(trap, savedTrap, useColorSnap);
    g_geomTrap = mix(g_geomTrap, savedGeomTrap, useColorSnap);

    // Persist the capped geometric trap into g_geomTrapFinal so the colour
    // sampler reads the value at the actual hit point. mapDist() (called
    // later for normals / shadows / AO) resets g_geomTrap and re-accumulates
    // it from a different position, which is why we need the side channel.
    // Standard g_orbitTrap doesn't need this — mapDist never writes to it.
    g_geomTrapFinal = g_geomTrap;

    // Color mode 8 = LLI (Last Length Iteration) decomposition — needs lastLength from escape check
    bool useLLI = (abs(uColorMode - 8.0) < 0.1) || (abs(uColorMode2 - 8.0) < 0.1);
#ifdef USE_TEXTURE
    if (uUseTexture > 0.5) {
        if (abs(uTextureModeU - 8.0) < 0.1) useLLI = true;
        if (abs(uTextureModeV - 8.0) < 0.1) useLLI = true;
    }
#endif
    float outTrap = useLLI ? lastLength : trap;
    g_orbitEnds = vec2(lastLength, trap);

    // --- FEATURE INJECTION: POST-MAP (accumulative) ---
    // Variables in scope: p_fractal, finalD, decomp, smoothIter, outTrap
    ${p}

    // When color iteration limit is active, use capped iter for normalized coloring value
    float colorIterNorm = mix(smoothIter / max(1.0, uIterations), savedIter / max(1.0, uColorIter), useColorSnap);
    return vec4(finalD, outTrap, colorIterNorm, decomp);
}

// --- OPTIMIZED GEOMETRY-ONLY ESTIMATOR ---
// Strips out all Orbit Trap, Coloring, Decomposition, and Smoothing logic.
// Used for Shadows, AO, and Normals.
float mapDist(vec3 p) {
    vec3 p_fractal = applyPrecisionOffset(p, uSceneOffsetLow, uSceneOffsetHigh);
    applyWorldRotation(p_fractal);

    vec4 z = vec4(p_fractal, uParamB);
    vec4 c = mix(z, vec4(uJulia, uParamA), step(0.5, uJuliaMode));

    float dr = 1.0;
    // We still need 'trap' for formula signatures, but the compiler will DCE it since we don't return it.
    float trap = 1e10;
    g_geomTrap = 1e10;

    // Add missing iter definition for compatibility with loopInit chunks that might expect it
    float iter = 0.0;

    ${r}
    ${a}

    // Geometry-only twin of map()'s bailout — see that comment for the rationale.
    float bailout = max(uDeBailout, 1.0);

    // Geometry Loop
    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= int(uIterations)) break;

        ${s}

        // --- Main Formula ---
            applyPreRotation(z.xyz);

            #ifndef SKIP_PRE_BAILOUT
            if (${v} > bailout) break;
            #endif

            ${e}

            applyPostRotation(z.xyz);

        // Track completed iterations so getDist expressions that use iter
        // (e.g. r * pow(Scale, -iter)) receive the correct count for shadow marching.
        iter += 1.0;

        if (dr > 1.0e10 || ${v} > bailout) break;

        ${i}
    }

    float r = ${y};
    float safeDr = max(abs(dr), 1.0e-10);

    ${b?"float finalD = numericDistance(p, 2.5);":`vec2 distRes = getDist(r, safeDr, iter, z);

    float finalD = distRes.x;`}

    ${m}

    // --- FEATURE INJECTION: POST-DIST (accumulative) ---
    ${u}

    return finalD;
}

// Wrapper for Coloring
vec4 DE(vec3 p_ray) {
    return map(p_ray + uCameraPosition);
}

// Wrapper for Geometry (Shadows/AO/Normals)
float DE_Dist(vec3 p_ray) {
    return mapDist(p_ray + uCameraPosition);
}`},Vo=`
// What a Gradient Map's mapping reads for the orbit's length: Potential its length at escape, the others
// its closest approach. (Layers 1 and 2 share the one map() returned.)
vec4 mapInput(float mode, vec4 result) {
    return vec4(result.x, abs(mode - 8.0) < 0.1 ? g_orbitEnds.x : g_orbitEnds.y, result.zw);
}
// A layer's place on its gradient, from its mapping's value and its Twist. look: mapping, scale, offset, gamma.
float layerPosition(vec4 look, float v, float spiral) { return pow(abs(fract(mod(v * look.y + look.z + spiral, 1.0))), look.w); }

vec3 surfaceNormal(vec3 p_ray, vec3 p_fractal, float eps, bool camera) {
    float reach = camera ? eps : eps * 1.5;
    float dist = length(p_ray);
    vec3 n = vec3(0.0);
    float open = 0.0;
    int first = uOpaqueZero, last = uCavityOn > 0.5 ? 7 : 4;   // 0-3: the normal; 4-6: Cavity
#ifdef NUMERIC_DE
    vec3 numeric = numericNormal(p_ray + uCameraPosition, reach);   // @see docs/adr/0085
#ifndef MAP_BUMP
    first = 4; n = numeric;
#endif
#endif
#ifdef MAP_BUMP
    // map() writes the orbit's readings at each sample; the layers want the surface's own.
    vec4 orbitTrap = g_orbitTrap; vec2 orbitEnds = g_orbitEnds; float geomTrap = g_geomTrapFinal;
    int b = int(uMapBump.y + 0.5);
    vec4 look = uLayerLook[b];
    vec3 slope = vec3(0.0);
#endif
    for (int i = first; i < last; i++) {
        float room = dist * uCavitySize * (i == 4 ? 0.004 : i == 5 ? 0.012 : 0.036);
        vec3 o = i > 3 ? n : vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) * 2.0 - 1.0;
        vec3 at = o * (i < 4 ? reach : room);
#ifdef MAP_BUMP
        vec4 there = DE(p_ray + at);
        float d = there.x;
#else
        float d = DE_Dist(p_ray + at);
#endif
        if (i > 3) { open += clamp(d / room, 0.0, 1.0) / 3.0; continue; }
#ifdef MAP_BUMP
        vec3 there3 = uLayerFrame[b] * (p_fractal + at);
        float v = getMappingValue(look.x, there3, mapInput(look.x, there), vec3(0.0, 1.0, 0.0), 1.0);
        float h = textureLod0(uMapGradients, vec2(layerPosition(look, v, gmt_colorSpiral(there3, uLayerMore[b].x, uLayerMore[b].y)), uMapPaint[b].w)).a;
        slope += o * h;
#endif
        n += o * d;
        if (i == 3) {
#ifdef NUMERIC_DE
            n = numeric;
#else
            n = dot(n, n) < 1.0e-20 ? vec3(0.0, 1.0, 0.0) : normalize(n);
#endif
        }
    }
#ifdef MAP_BUMP
    g_orbitTrap = orbitTrap; g_orbitEnds = orbitEnds; g_geomTrapFinal = geomTrap;
    if (camera) {
        slope *= 0.25 * dist * uMapBump.x * 0.02 / reach;   // in proportion to the distance: the same at every zoom
        n = normalize(n - (slope - n * dot(slope, n)));
    }
#endif
    g_surface = vec4(abs(dot(n, p_ray)) / max(dist, 1.0e-20), dist, uCavityOn > 0.5 ? open : 1.0, 0.5);
    return n;
}
`,Va=(e="")=>`
// ------------------------------------------------------------------
// SHARED SURFACE EVALUATION
// ------------------------------------------------------------------

vec3 GetNormal(vec3 p_ray, float eps) {
#ifdef NUMERIC_DE
    // Numerical estimator: the DE is a finite difference, so finite-differencing it
    // again (below) gives difference-of-difference noise. Use the escape-time gradient
    // directly, probed at the pixel footprint eps to avoid speckle. @see docs/adr/0085
    return numericNormal(p_ray + uCameraPosition, eps);
#else
    // High Quality: Tetrahedron Normal (4 taps), for the reflections' footprint (features/reflections).
    // The 4 taps through ONE DE_Dist call site (the formula inlined once, not four times).
    // uOpaqueZero keeps it a loop. @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
    vec2 k = vec2(1.0, -1.0);
    vec3 n = vec3(0.0);
    for (int i = 0; i < 4 + uOpaqueZero; i++) {
        vec3 o = i == 0 ? k.xyy : i == 1 ? k.yyx : i == 2 ? k.yxy : k.xxx;
        n += o * DE_Dist(p_ray + o * eps);
    }
    
    if (dot(n, n) < 1.0e-20) return vec3(0.0, 1.0, 0.0);

    return normalize(n);
#endif
}

${Vo}
#ifdef MAP_SURFACE
// While a Map drives one of them (features/gradientMaps.ts): the surface's own Metallic, Reflectivity and
// Coat, set by getSurfaceMaterial. Every reader after it reads them by the sliders' names (below it).
// They stay live through the light's march, which is why no other program has them.
vec3 g_mapSurface = vec3(0.0);
#endif

// The Thin Film's thickness at the surface last evaluated, in nanometres (materials.ts MATERIAL_LOGIC).
// A global: the lighting reads it after getSurfaceMaterial, whose outputs every caller spells out.
//
// Switches are worked out on the CPU and the shader only adds (coloring/layerUniforms.ts): uFilmNm is 0
// without a film, uLayer3Amount is Layer 3's strength, nudged when a mapping reads the noise and the layer
// is not mixed in. As conditions here (one more || term in useL2 or useL3 was enough) they made Direct's
// frame 27% slower with the film off, and path tracing's 60-70% (ADR-0155). Time both modes' boot scene and
// the PT Lab heroes after any edit here.
float g_filmNm = 0.0;
// THE GROUND PLANE has none of the fractal's Metallic, Coat or Rim. The lighting tells it by its normal,
// uGroundPlane.xyz, a millionth longer than a unit vector (ground_plane.ts), so that no face of a fractal
// equals it. Not by a flag: one kept across Direct's shadow march cost 20% of the frame with the floor off.
float surfRim(vec3 n)   { return n == uGroundPlane.xyz ? 0.0 : uRim; }
float surfFilmNm(vec3 n, float nm) { return n == uGroundPlane.xyz ? 0.0 : nm; }   // a film of 0 nm has no colour

// Evaluate surface properties (Albedo, Normal, Roughness, Emission)
// Used by both Direct Lighting and Path Tracer
void getSurfaceMaterial(vec3 p_ray_in, vec3 p_fractal_in, vec4 result, float d, out vec3 albedo, out vec3 n, out vec3 emission, out float roughness, bool highQuality) {
    // Initialize outputs to satisfy strict compilers (X4000)
    albedo = vec3(0.0);
    n = vec3(0.0, 1.0, 0.0);
    emission = vec3(0.0);
    roughness = 0.5;

    float distFromFractalOrigin = length(p_fractal_in);
    float pixelSizeScale = uPixelSizeBase / uInternalScale;
    
    // Matches trace.ts precision floor — PRECISION_RATIO_HIGH of distance from fractal origin
    float floatLimit = max(1.0e-20, distFromFractalOrigin * PRECISION_RATIO_HIGH);
    
    float orthoPixelFootprint = (uCamType > 0.5 && uCamType < 1.5) ? pixelSizeScale : pixelSizeScale * d;
    float visualLimit = orthoPixelFootprint * (1.0 / uDetail);
    
    float eps = max(floatLimit, visualLimit);

    // Alias inputs (No Retreat/Modification)
    vec3 p_ray = p_ray_in;
    vec3 p_fractal = p_fractal_in;
    
    n = surfaceNormal(p_ray, p_fractal, eps, highQuality);

    // --- Layer 3: Procedural Noise & Bump Mapping ---
    // Calculate if needed for Surface OR Emission (Mode 3) OR a mapping that reads it
    float noiseVal = 0.0;
    vec3 noiseP = p_fractal * uLayer3Scale;
    bool useL3 = (uLayer3Amount > 0.0 || abs(uLayer3Bump) > 0.0 || abs(uEmissionMode - 3.0) < 0.1);
    
    if (useL3) {
        // The value (k = 0) and the three bump taps (k = 1-3, along x, y, z) through ONE getLayer3Noise
        // call site, in a loop the compiler cannot unroll: written out there were four, over a second of
        // path tracing's cold compile each, and 1.2 s of Direct's together. The bump on the camera's hit only.
        // @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
        bool l3Bump = abs(uLayer3Bump) > 0.001 && highQuality;
        vec3 l3Grad = vec3(0.0);
        for (int k = 0; k < (l3Bump ? 4 : 1) + uOpaqueZero; k++) {
            vec3 axis = vec3(k == 1 ? 1.0 : 0.0, k == 2 ? 1.0 : 0.0, k == 3 ? 1.0 : 0.0);
            float v = getLayer3Noise(noiseP + axis * 0.01);   // a fixed step, in the noise's own space
            if (k == 0) noiseVal = v; else l3Grad += axis * (v - noiseVal);
        }
        if (l3Bump) n = normalize(n - l3Grad * uLayer3Bump * 10.0);   // 10x, to show at world scale
    }

    g_surface.w = noiseVal * 0.5 + 0.5;

    // --- THE LAYERS: Layer 1 (0), Layer 2 (1) and the Gradient Maps that are on (2 to uLayerCount) ---
    // Each: its mapping, its place on its gradient (coloring/layerUniforms.ts packs them), and the gradient's
    // colour, or for a Map also its brightness as picked (a), into what it drives. ONE mapping call for all,
    // in a loop whose count the compiler cannot see: one call per layer was 0.3 to 0.4 s of cold compile each
    // time the mappings grew. A Map's weights are 0 for all it does not drive.
    vec3 col1 = vec3(0.0), col2 = vec3(0.0);
    // Layer 2 is worked out for the colour OR for Self-illumination (Emission Source Layer 2)
    bool useL2 = (uBlendOpacity > 0.01 || abs(uEmissionMode - 2.0) < 0.1);
    float mapRough = uRoughness, mapFilm = uFilmNm;
    vec3 mapGlow = vec3(0.0);
#ifdef MAP_SURFACE
    g_mapSurface = vec3(uReflection, uSpecular, uCoat);
#endif
    for (int i = 0; i < uLayerCount; i++) {
        if (i != 1 || useL2) {
            vec4 look = uLayerLook[i];
            vec3 at = uLayerFrame[i] * p_fractal;   // the layer's Rotation
            float v = look.x > 22.5 ? dot(albedo, vec3(0.2126, 0.7152, 0.0722))
                : getMappingValue(look.x, at, i < 2 ? result : mapInput(look.x, result), uLayerFrame[i] * n, 1.0);
            float t = layerPosition(look, v, gmt_colorSpiral(at, uLayerMore[i].x, uLayerMore[i].y));
            vec3 over = vec3(0.0); vec2 how = vec2(0.0);   // a colour to blend in: opacity, mode
            if (i == 0) {
#ifdef USE_TEXTURE
                // Compile-gated: uUseTexture is a checkbox (default off), but ANGLE predicates the runtime
                // if() and runs getTextureColor() anyway.
                if (uUseTexture > 0.5) col1 = getTextureColor(p_fractal, n, result); else
#endif
                col1 = textureLod0(uGradientTexture, vec2(t, 0.5)).rgb;
                albedo = col1;
            } else if (i == 1) {
                col2 = textureLod0(uGradientTexture2, vec2(t, 0.5)).rgb;
                over = col2; how = vec2(uBlendOpacity > 0.01 ? uBlendOpacity : 0.0, uBlendMode);
            } else {
                vec4 paint = uMapPaint[i], g = textureLod0(uMapGradients, vec2(t, paint.w));
                over = g.rgb; how = paint.xy;
                mapGlow += g.rgb * paint.z;
                mapRough = mix(mapRough, g.a, uMapDrive[i].x);
#ifdef MAP_SURFACE
                g_mapSurface = mix(g_mapSurface, vec3(g.a), uMapDrive[i].yzw);
#endif
                mapFilm = mix(mapFilm, g.a * ${Sa.toFixed(1)}, uLayerMore[i].z);
            }
            if (how.x > 0.0) albedo = blendColors(albedo, over, how.x, how.y);
        }
        // The noise's colour (Layer 3) goes over Layers 1 and 2 and under the Maps.
        if (i == 1 && uLayer3Amount > 0.001) albedo = mix(albedo, uLayer3Color, (noiseVal * 0.5 + 0.5) * uLayer3Amount);
    }

    // --- FEATURE INJECTION: MATERIAL PROPERTIES ---
    // Inject Emission, Roughness, and other surface logic here.
    // Features use builder.addMaterialLogic() to inject code at this point.
    // Variables in scope: albedo, n, emission, roughness, p_fractal, result
    ${e}
#ifdef MAP_SURFACE
    // Water and the Ground Plane (result.w past the fractal's 0 to 1) have materials of their own.
    if (result.w > 1.5) g_mapSurface = vec3(uReflection, uSpecular, uCoat);
#endif
}
#ifdef MAP_SURFACE
#undef uReflection
#undef uSpecular
#undef uCoat
#define uReflection g_mapSurface.x
#define uSpecular g_mapSurface.y
#define uCoat g_mapSurface.z
#endif
float surfMetal(vec3 n) { return n == uGroundPlane.xyz ? 0.0 : uReflection; }
float surfCoat(vec3 n)  { return n == uGroundPlane.xyz ? 0.0 : uCoat; }
`,$a=e=>e.trim().length===0?`    ${e}`:`    ${e}
    veil = mix(vec4(0.0, 0.0, 0.0, 1.0), veil, mediumTransmittance(ro, rd, d));   // Physical Fog in front of it`,Ha=(e,t,o="",a=!1)=>{const r=a?`
        // The path tracer's medium (ADR-0151): a miss that scatters in the fog is path traced too.
        float camFlight = hit ? -1.0 : cameraFlight(ro, rd, 1.0e30);   // a hit's is drawn in the path tracer
        col = calculatePathTracedColor(ro, rd, camFlight >= 0.0 ? camFlight : dSurface, result, stochasticSeed, camFlight >= 0.0, hit, col);
    `:`
        if (hit) ${e?"col = calculatePathTracedColor(ro, rd, dSurface, result, stochasticSeed);":"col = calculateShading(ro, rd, dSurface, result, stochasticSeed);"}
    `;return`
// ------------------------------------------------------------------
// MAIN RENDER LOOP
// ------------------------------------------------------------------

// Output Layout for GLSL 3.00 ES - single color output
layout(location = 0) out vec4 pc_fragColor;

// Safety to prevent NaNs/Infs from poisoning the accumulation buffer — NOT a
// firefly clamp (that is the path tracer's Firefly Clamp, clampByLuminance).
// The ceiling is the half-float accumulation buffer's range (65504; mobile).
// It was 200 until 2026-12-17: a hidden second clamp that cut a real HDR sun
// (~60000, seen or reflected) to 200 and capped the Firefly Clamp setting
// itself. The PT Lab measured it: sun + sky scenes lost ~52% of their light.
vec3 sanitizeColor(vec3 col) {
    return min(max(col, vec3(0.0)), vec3(65000.0));
}

// THE BACKDROP (Stage G): what a camera ray sees behind the fractal, rendered for this frame by the
// environment's own backdrop pass at the full output's pixel centres, at full detail (the Ground,
// the Sky and its clouds, the Sun lights' shapes, the stars; Strength x Visible; the camera blur's
// softening: EnvironmentPasses, chunks/envPasses.ts) and looked up here where this ray points, so
// sub-pixel jitter and the lens land on the right texels. The texture covers uBackdropRect
// (full-output pixels: origin, size; the frame or a bucket, plus a margin for the lens); a ray
// beyond it reads its edge (clamped). An orthographic view has one direction: its own pixel.
vec3 backdropAt(vec3 rd, vec2 uvCoord) {
    vec2 uvFull = (uCamType > 0.5 && uCamType < 1.5)
        ? uImageTileOrigin + uvCoord * uImageTileSize
        : cameraNdcOf(rd) * 0.5 + 0.5;
    vec2 px = uvFull * uFullOutputResolution - uBackdropRect.xy;
    return textureLod(uBackdrop, clamp(px, vec2(0.5), uBackdropRect.zw - 0.5) * uBackdropTexel, 0.0).rgb * uBackdropScale;
}

vec3 renderPixel(vec2 uvCoord, float seedOffset, out float outDepth) {
    vec3 ro = vec3(0.0);
    vec3 rd = vec3(0.0, 0.0, 1.0);
    float stochasticSeed = 0.0;
    vec3 roClean, rdClean;

    getCameraRay(uvCoord, ro, rd, stochasticSeed, roClean, rdClean);

    // Background = THE SKY (the backdrop pass: the Ground, the Sky, the Sun lights at Visible, the
    // stars) at the backdrop scale, uEnvBackgroundStrength = Strength x Visible (Strength 0 reads
    // as 1, features/envLevels.ts envBackdropScale); 0 → black backdrop (ADR-0098). The camera
    // blur's softening of the sky (main.ts until Stage G: a mip-LOD blur by the DoF aperture on top
    // of the lens-jittered ray) is in the pass; the lens jitter is this ray's own (backdropAt).
    // Looked up before the trace, though it is held through it: after it, each pixel waits for the fetch
    // and Balanced's frame took 10% longer (2026-12-26), as main() found for the history.
    vec3 backdrop = backdropAt(rd, uvCoord);
    float d = 0.0;
    vec4 result = vec4(0.0);

    vec3 glow = vec3(0.0);
    vec3 fogScatter = vec3(0.0);
    float volumetric = 0.0;

    // Primary Ray Trace
    bool hit = traceScene(ro, rd, d, result, glow, stochasticSeed, volumetric, fogScatter);
    hit = groundHit(ro, rd, hit, d, result);   // the Ground Plane (features/ground_plane.ts)

    if (!hit && d < 0.001) d = MISS_DIST;
    float dSurface = d;   // what is shaded; a light sphere in front of it moves d to itself

    // The fog's colour along this ray (fogRadiance, ADR-0097), once: the veil and the backdrop both take it.
    vec3 fogRad = fogRadiance(rd, uFogSeen);
    vec3 col = mix(backdrop, fogRad, clamp(uFogIntensity, 0.0, 1.0));

${`
    // THE VEIL (ADR-0158): everything between the camera and the shaded picture (fog, glow, haze, light
    // spheres) dims it by one factor and adds light, so it is worked out BEFORE the shading, as a vec4: rgb the
    // light added, a the share of the picture let through. The shading then runs with those four numbers and the
    // depth held for it, where it was the ray twice over, the glow, the haze and the fog: about 17.
    // @see docs/adr/0158-fog-and-glow-are-worked-out-before-the-shading.md
    vec4 veil = vec4(0.0, 0.0, 0.0, 1.0);
    // --- FEATURE INJECTION: COMPOSITING ---
${a?$a(o):`    ${o}`}
    applyPostProcessing(veil, d, fogRad, glow, volumetric, fogScatter);
    // Project hit point onto clean (un-jittered) ray for stable depth readback
    // When DoF is off, roClean==ro and rdClean==rd so this equals d
    outDepth = dot(ro + rd * d - roClean, rdClean);
`}
    ${r}

    return col * veil.a + veil.rgb;
}

void main() {
    // Read at the top, though it is held to the last line: read there instead, each pixel waits for the
    // fetch with nothing else to do, and Direct's frame took 7 to 9% longer (Fastest, Balanced; ADR-0158).
    vec4 history = texture(uHistoryTexture, vUv); // texture() in GLSL 3

    // --- Region Check ---
    if (vUv.x < uRegionMin.x || vUv.y < uRegionMin.y || vUv.x > uRegionMax.x || vUv.y > uRegionMax.y) {
        pc_fragColor = history;
        return;
    }

    // --- Normal rendering for all pixels ---
    float depth;
    vec3 col = renderPixel(vUv, 0.0, depth);
    col = sanitizeColor(col);
    vec3 safeHistory = history.rgb;

    vec3 finalCol = mix(safeHistory, col, uBlendFactor);

    // Alpha channel write:
    //   Beauty / depth passes store the projected depth (the physics probe reads it,
    //   and the depth post-process branch normalizes it).
    //   Alpha pass stores per-sample binary coverage (1.0 for a surface hit, 0.0 for sky).
    //   Accumulating that binary signal across the Halton-jittered sub-pixel samples averages
    //   out to fractional coverage — i.e. properly anti-aliased edges in the final mask, for
    //   free from the existing TAA pipeline.
    //
    //   Hit threshold is MISS_DIST minus a safety margin: depth is a projection of d along the
    //   un-jittered ray, so DoF jitter can push genuine hits slightly past MISS_DIST. The
    //   margin absorbs that without flipping real hits to "sky".
    //   Beauty with camera blur stores MINUS the pixel's sharpness, 1 / its blur in pixels (1 = in focus),
    //   averaged over its samples: a tenth of it in focus makes it a fairly sharp one. The display smooths
    //   by it (post_process.ts pictureAt). Negative, so nobody takes it for a distance; that is one ray
    //   without the lens (PickingController.depthSource).
    //   Its history is read here, with a return of its own: held from the read above through the march, or
    //   read here under a plain if, that one number made Balanced 6 to 11% slower with the camera blur off
    //   (GPU timer, 2026-12-27), and in a loop of one or none the path tracer compiled 0.2 s longer.
    float alphaOut = (uOutputPass > 0.5 && uOutputPass < 1.5)
        ? step(depth, MISS_DIST - 100.0)
        : depth;
    if (uDOFStrength > 0.0 && uOutputPass < 0.5) {
        pc_fragColor = vec4(finalCol, mix(textureLod(uHistoryTexture, vUv, 0.0).a, -1.0 / max(cameraBlurPx(depth), 1.0), uBlendFactor));
        return;
    }
    pc_fragColor = vec4(finalCol, alphaOut);
}
`},Xa=`
vec3 cameraRayDir(vec2 uv, out vec3 ro) {
    vec3 forward = uCamForward;
    vec3 right = uCamBasisX;
    vec3 up = uCamBasisY;
    ro = vec3(0.0);
    if (uCamType > 1.5) {
        // EQUIRECTANGULAR (360 SKYBOX)
        float lambda = uv.x * PI;
        float phi = uv.y * 1.5707963268;
        float cPhi = cos(phi);
        vec3 localRd = vec3(
            sin(lambda) * cPhi,
            sin(phi),
            -cos(lambda) * cPhi
        );
        vec3 r = normalize(right);
        vec3 u = normalize(up);
        vec3 f = normalize(forward);
        return r * localRd.x + u * localRd.y + f * -localRd.z;
    }
    if (uCamType > 0.5) {
        // ORTHOGRAPHIC
        ro = uv.x * right + uv.y * up;
        return normalize(forward);
    }
    // PERSPECTIVE
    return normalize(forward + uv.x * right + uv.y * up);
}

// The full output's ndc a ray direction comes from (perspective, equirect; not orthographic).
vec2 cameraNdcOf(vec3 rd) {
    vec3 f = uCamForward, r = uCamBasisX, u = uCamBasisY;
    if (uCamType > 1.5) {
        float lx = dot(rd, normalize(r)), ly = dot(rd, normalize(u)), lf = dot(rd, normalize(f));
        return vec2(atan(lx, lf) / PI, asin(clamp(ly, -1.0, 1.0)) / 1.5707963268);
    }
    float k = max(dot(rd, f) / dot(f, f), 1.0e-6);
    return vec2(dot(rd, r) / (dot(r, r) * k), dot(rd, u) / (dot(u, u) * k));
}
`,qa=`
float cameraBlurPx(float depth) {
    float px = uFullOutputResolution.y * uDOFStrength * (uCamType > 1.5 ? 0.318309886 : 0.5 / length(uCamBasisY));   // the 360 view is half a turn high
    return px * (uCamType > 0.5 && uCamType < 1.5 ? abs(1.0 - depth / uDOFFocus) : abs(1.0 / max(depth, 1.0e-9) - 1.0 / uDOFFocus));
}
`,go=e=>`
// ------------------------------------------------------------------
// STAGE 1: RAY GENERATION
// Handles Camera Basis and Depth of Field
// ------------------------------------------------------------------
${Xa}${qa}
void getCameraRay(vec2 uvCoord, out vec3 ro, out vec3 rd, out float stochasticSeed, out vec3 roClean, out vec3 rdClean) {
    // IMAGE-TILE UV REMAP: map the fullscreen quad's UV (0..1 across this render surface)
    // into the full-output image's UV space. Default uImageTileOrigin=(0,0), uImageTileSize=(1,1)
    // makes this a no-op (uvFull == uvCoord). During tiled bucket export, each tile sets
    // origin/size to its slice so primary rays cover the correct sub-frame of the full image
    // while the camera basis stays configured for the full-output aspect.
    vec2 uvFull = uImageTileOrigin + uvCoord * uImageTileSize;
    vec2 uv = uvFull * 2.0 - 1.0;

    // Store original UV for stable noise lookup (before jitter)
    vec2 uvOriginal = uv;

    // --- TAA JITTER (Calculated on CPU) ---
    // Jitter behavior:
    // - During navigation (blendFactor >= 0.99): NO jitter (stable view)
    // - During accumulation (blendFactor < 0.99): Jitter applied for TAA anti-aliasing
    // isMoving = true means camera is moving (navigation), false means accumulating
    bool isMoving = uBlendFactor >= 0.99;
    if (!isMoving && uResolution.x > 0.5) {
        // Jitter magnitude = 1 render-surface pixel in NDC, then scaled to full-output NDC
        // by uImageTileSize so it corresponds to 1 output pixel regardless of tiling.
        vec2 pixelSize = 2.0 / uResolution * uImageTileSize;
        uv += uJitter * pixelSize * 0.5;
    }

    stochasticSeed = 0.5; // Default safe value
    
    // Cache blending factor locally to help compiler optimization
    float blendFactor = uBlendFactor;
    
    // --- STOCHASTIC SEED GENERATION ---
    bool needNoise = false;
    
    needNoise = true;
    
    // Use Blue Noise Red Channel as base seed
    // Use stable noise during navigation, animated during accumulation for better convergence
    if (needNoise) {
        vec2 noiseCoord = uvOriginal * 0.5 + 0.5; // Convert from NDC [-1,1] to [0,1] (full-output UV)
        // Use full-output resolution so the blue-noise LUT sampling is continuous across image tiles.
        // In single-image mode uFullOutputResolution == uResolution, so behavior is unchanged.
        vec2 noisePixel = noiseCoord * uFullOutputResolution;
        stochasticSeed = isMoving ? getStableBlueNoise4(noisePixel).r
                                 : getBlueNoise4(noisePixel).r;
    }
    
    vec3 right = uCamBasisX;
    vec3 up = uCamBasisY;

    // --- PROJECTION (perspective, orthographic, the 360 equirect): CAMERA_PROJECTION_GLSL ---
    rd = cameraRayDir(uv, ro);

    // Save clean ray before DoF jitter — used for stable depth readback
    roClean = ro;
    rdClean = rd;

    // --- DEPTH OF FIELD ---
    // DOF noise behavior:
    // - During navigation (isMoving): Stable per-pixel noise for blur preview
    // - During accumulation: Animated noise for Monte Carlo convergence
    if (uDOFStrength > 0.000001) {
        vec3 focalPoint = ro + rd * uDOFFocus;
        
        // Stable blue noise during navigation; while accumulating, the lens's own
        // QMC dimension (blue_noise.ts qmc2), stratified across samples and
        // independent of every shading decision.
        vec2 noiseCoord = uvOriginal * 0.5 + 0.5; // Convert from NDC [-1,1] to [0,1] (full-output UV)
        vec2 noisePixel = noiseCoord * uFullOutputResolution;
        vec2 lens = isMoving ? getStableBlueNoise4(noisePixel).rg
                             : qmc2(QMC_LENS);

        float r = sqrt(lens.x);
        float theta = lens.y * TAU;

        // Polygonal Bokeh Shape (Hexagon)
        float blades = 6.0;
        float segment = TAU / blades;
        float localTheta = mod(theta, segment) - (segment * 0.5);
        float polyRadius = cos(PI / blades) / cos(localTheta);
        r *= polyRadius;
        
        theta += 0.26; // Rotation offset
        
        vec2 offset = vec2(cos(theta), sin(theta)) * r * uDOFStrength;
        offset.y *= 1.3; // Anamorphic squash
        
        vec3 lensOffset = normalize(right) * offset.x + normalize(up) * offset.y; 
        ro += lensOffset;
        
        // Recalculate ray direction to converge at focal point
        // Works for both Perspective and Orthographic (Tilt-Shift effect)
        rd = normalize(focalPoint - ro);
    }
}
`,zt=(e={})=>{const{isMobile:t=!1,enableGlow:o=!1,precisionMode:a=0,glowQuality:s=0,volumeBodyCode:r="",volumeFinalizeCode:n="",functionName:i="traceScene",kernel:l={},footprintFromCamera:m=!1,groundPlane:p=!1,volumeStepWeight:u}=e,d=!!l.refine,g=!!u&&r.trim().length>0,b=g?`${u.decl}
`:"",y=g?`vec3 wAccColor0 = accColor, wAccScatter0 = accScatter; float wAccAlpha0 = accAlpha;
        `:"",v=g?`
        if (any(notEqual(accColor, wAccColor0)) || any(notEqual(accScatter, wAccScatter0)) || accAlpha != wAccAlpha0) {
            float stepW = ${u.expr};
            accColor = wAccColor0 + (accColor - wAccColor0) * stepW;
            accScatter = wAccScatter0 + (accScatter - wAccScatter0) * stepW;
            accAlpha = wAccAlpha0 + (accAlpha - wAccAlpha0) * stepW;
        }`:"",f=a===1||t?`
        float floatPrecision = max(PRECISION_RATIO_LOW, distFromFractalOrigin * PRECISION_RATIO_LOW);  // Low precision: ~10 ppm
    `:`
        float floatPrecision = max(1.0e-20, distFromFractalOrigin * PRECISION_RATIO_HIGH);  // High precision: ~0.5 ppm
    `,S=n.trim().length>0?`vec3 p_end = ro + rd * d;
    h = map(p_end + uCameraPosition);
    h.x = MISS_DIST;
    vec3 p = p_end;
    ${n}`:"h = vec4(MISS_DIST, 0.0, 0.0, 0.0);";return`
// ------------------------------------------------------------------
// STAGE 2: RAYMARCHING (Flattened & Optimized)
// ------------------------------------------------------------------

${b}bool ${i}(vec3 ro, vec3 rd, out float d, out vec4 result, inout vec3 glow, float stochasticSeed, inout float volumetric, out vec3 fogScatter) {
    d = 0.0;
    result = vec4(0.0);

    // 1. Bounding Sphere
    // Pre-compute the world-origin offset once. uCameraPosition + uSceneOffset*
    // are all frame-constant and were being re-summed every march step at the
    // precision-check site below — moving the addition outside the loop saves
    // 2 vec3 adds per step per pixel (audit Tier 1).
    vec3 worldOriginOffset = uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;
    vec3 sphereCenter = -(uSceneOffsetHigh + uSceneOffsetLow);
    vec2 bounds = intersectSphere(ro - sphereCenter, rd, BOUNDING_RADIUS);
    if (bounds.x > bounds.y) { fogScatter = vec3(0.0); return false; }

    d = max(0.0, bounds.x);

    // 2. Flattened Accumulators
    vec3 accColor = vec3(0.0);
    vec3 accScatter = vec3(0.0); // Volumetric scatter (god rays) accumulator
    float accDensity = 0.0;
    float accAlpha = 0.0; // Scalar glow accumulator for Fast Mode
    
    // 3. Loop Config
    int limit = int(uMaxSteps);
    float maxMarch = ${p?"min(MAX_DIST, groundRay(ro, rd))":"MAX_DIST"};
    
    // Temporary Hit holder (distance, trap, iter, decomp)
    vec4 h = vec4(0.0);

    // --- CANDIDATE TRACKING (Overstep Recovery) ---
    // Tracks the closest the ray ever got to a surface, normalized by the required precision at that depth.
    float minCandidateRatio = 1.0e10;
    float candidateD = -1.0;
    vec4 candidateH = vec4(0.0);
${d?`    float dPrev = d;          // last OUTSIDE sample → bracket [dPrev,d] for the hit refine below
`:""}    float mb3dRLastDE = 0.0;     // DE at the previous march point
    float mb3dRLastStep = 0.0;   // previous step width (world units)
    float mb3dRSF = 1.0;         // RSFmul convergence damper, clamped to [0.5, 1.0]
    bool  mb3dPrimed = false;    // skip clamp/damper on the first sample (no history yet)

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= limit) break;

        vec3 p = ro + rd * d;
        
        // A. Distance Estimation
        // When no per-step volumetric body needs trap data, use mapDist() —
        // distance only, skipping orbit-trap mins / decomposition / smoothing.
        h = map(p + uCameraPosition);
        
        // B. Volumetric Effects (Inlined Code Block)
        // Uses: d, h, p, accColor, accDensity, accAlpha
        ${y}${r}${v}
        
        // C. Precision
        vec3 p_fractal_approx = p + worldOriginOffset;
        float distFromFractalOrigin = length(p_fractal_approx);
        
        ${f}
        
        // Dynamic Epsilon (Cone Tracing). uPixelSizeBase is viewport-pixel size
        // (invariant to adaptive downscale — see UniformManager.syncFrame). The
        // uDetail / uInternalScale factor also cancels DPR from the threshold, so
        // uPixelThreshold means "fraction of a viewport pixel" across all scales.
        // Ortho: parallel rays → pixel footprint is constant.
        // Perspective/360: cone widens with distance → scale by d.
        float effectiveDetail = uDetail / uInternalScale;
        float pixelFootprint = (uCamType > 0.5 && uCamType < 1.5)
            ? uPixelSizeBase
            : uPixelSizeBase * ${m?"length(p)":"d"};
        float threshold = pixelFootprint * (uPixelThreshold / effectiveDetail)${m?" * uPTShadowTolerance":""};
        float finalEps = max(threshold, floatPrecision);
            // MB3D overstep clamp + RSFmul damper (CalcThread.pas:223-230)
            if (mb3dPrimed) {
                h.x = min(h.x, mb3dRLastDE + mb3dRLastStep);     // clamp a non-Lipschitz DE jump
                if (mb3dRLastDE > h.x + 1.0e-30) {
                    float mb3dT = mb3dRLastStep / (mb3dRLastDE - h.x);
                    mb3dRSF = (mb3dT < 1.0) ? max(0.5, mb3dT) : 1.0;
                } else { mb3dRSF = 1.0; }
            }

        // D. Hit Detection
        if (h.x < finalEps) {

            // Populate full map() data (orbit-trap, iter, decomposition) once
            // at the hit point — only the distance was tracked through the
            // inner loop when innerVolumeBodyEmpty is true. No-op otherwise.
            

            // (Surface "Edge Polish" refinement removed 2026-06-19 — it was a
            // never-useful control, default-0 and inert, and its loop carried a
            // live mapDist inline worth ~1.2–1.7s of cold compile. @see docs/adr/0076)
${d?`            // --- MB3D-style damped-bisection SURFACE REFINEMENT ---
            // The coarse march only BRACKETS: dPrev was outside (h.x >= finalEps),
            // d is inside (h.x < finalEps). A non-Lipschitz / over-estimating fused
            // DE oversteps a thin or discontinuous surface, so the accepted overshoot
            // scatters into "dust"; bisecting the ray parameter onto the DE==finalEps
            // crossing lands a coherent near face instead. Compile-gated on the quality
            // 'Surface Refinement' toggle (refineEnabled). @see MB3D RMdoBinSearch
            // (Calc.pas:1641), docs/adr/0084. Note the forward-only "Edge Polish"
            // above could only push deeper past the crossing — this steps BACK onto it.
            // uRefineActive is the instant runtime on/off (loop compiled but skipped at 0).
            if (uRefineActive > 0.5) {
                float dOut = dPrev;           // outside  (h.x >= finalEps here)
                float dIn  = d;               // inside   (h.x <  finalEps)
                for (int j = 0; j < REFINE_HARD_CAP; j++) {
                    if (j >= int(uRefineSteps)) break;
                    float dMid = 0.5 * (dOut + dIn);
                    // geometry-only twin — distance is all the root-find needs; keeps
                    // the inline cheap (mapDist, not map) per docs/adr/0076.
                    float hMid = mapDist((ro + rd * dMid) + uCameraPosition);
                    if (hMid < finalEps) dIn = dMid; else dOut = dMid;
                }
                d = dIn;                      // refined near-face surface (like MB3D)
                // h.yzw (trap/iter/decomp colour) kept from the overshoot map() — the
                // nudge is sub-pixel so colour is visually identical (docs/adr/0076).
            }
`:""}
            // Apply Final Volumetric Resolve (Inlined)
            vec3 p_final = ro + rd * d; 
            vec3 p = p_final; // Alias for volumeFinalizeCode
            ${n}
            
            // Output
            glow = accColor;
            fogScatter = accScatter;
            volumetric = accDensity;
            result = h; // h.x is dist, h.yzw is trap data
            return true;
        }

        // E. Candidate Tracking
        if (uOverstepTolerance > 0.0) {
            float ratio = h.x / finalEps;
            // Capture the 'closest miss'
            if (ratio < minCandidateRatio) {
                minCandidateRatio = ratio;
                candidateD = d;
                // Snapshot the full map() result already computed this step so
                // recovery can reuse it instead of re-inlining map() below.
                candidateH = h;
            }
        }
        
        // F. Step Advance
        // (Dynamic "Step Relaxation" removed 2026-06-19 — never-useful control,
        // default-0 and inert; straight-line ALU so removal is compile-neutral.)

        // Stochastic step jitter: break up deterministic DE banding.
        // Asymmetric [1-jitter, 1.0] — biased short to avoid overshoot.
        // uStepJitter=0 disables (stepJitter=1.0). uStepJitter=0.15 is default.
        // Applied in navigation too so the seed frame's march matches the converged
        // one — stochasticSeed is frozen (getStableBlueNoise4) while moving, so the
        // dither is stable (no shimmer) and animates only once accumulation starts.
        // Stochastic step jitter — coprime hash constants (127.1, 31.7) prevent banding artifacts
        float stepJitter = (1.0 - uStepJitter) + uStepJitter * fract(stochasticSeed * 127.1 + d * 31.7);
        ${d?`dPrev = d;   // remember this outside sample before advancing the ray
        `:""}mb3dRLastDE = h.x;
            // MB3D step: safety-subtract a fraction of the hit threshold, scale by the
            // step divisor (uFudgeFactor = MB3D sZstepDiv), damp by RSFmul
            // (CalcThread.pas:200). uMb3dDEsub = MB3D msDEsub (iOptions bit 2; 0 when unset).
            float mb3dStepW = max(floatPrecision * 0.5, (h.x - uMb3dDEsub * finalEps) * uFudgeFactor * mb3dRSF);
            mb3dRLastStep = mb3dStepW;
            mb3dPrimed = true;
            d += mb3dStepW * stepJitter;

        if (d > maxMarch) break;
    }
    
    // --- RECOVERY CHECK ---
    // If we missed, but we tracked a candidate that was within 'uOverstepTolerance' multiples of the threshold,
    // we assume we tunneled through a detailed surface and snap back to it.
    if (uOverstepTolerance > 0.0 && candidateD > 0.0) {
        // Example: If tolerance is 2.0, we accept misses that were within 2x the epsilon.
        // E.g. We missed with ratio 1.5, which is < 1.0 (hit) + 2.0 (tol).
        if (minCandidateRatio <= (1.0 + uOverstepTolerance)) {
             d = candidateD;
             // Re-evaluate map at the candidate position to get correct Trap/Color data
             // We can't trust 'h' because it's from the last missed step at infinity
             vec3 p_cand = ro + rd * d;
             // Reuse the full map() captured at the candidate step (same
             // position ro+rd*candidateD) — byte-identical to re-evaluating
             // map(p_cand), without re-inlining the heaviest body. @see docs/adr/0076
             result = candidateH;
             result.x = 0.0; // Force hit
             
             // Finalize volume for the recovered path? 
             // Strictly speaking we should, but for visual consistency we use the accumulated values.
             
             vec3 p = p_cand; // Alias for injected code which expects 'p'
             
             ${n}
             glow = accColor;
             fogScatter = accScatter;
             volumetric = accDensity;
             return true;
        }
    }

    // MISS: Resolve volume at infinity
    ${S}

    glow = accColor;
    fogScatter = accScatter;
    volumetric = accDensity;

    return false;
}
`},Bt=`
// ------------------------------------------------------------------
// COLORING & PATTERN GENERATION
// ------------------------------------------------------------------

// Forward Declaration for Linkage
vec3 getGlowColor(vec3 p_fractal, vec4 result);
float getMappingValue(float mode, vec3 p, vec4 result, vec3 n, float repeatScale);

// The 'getMappingValue' function is now injected dynamically by ColoringFeature.
// See features/coloring/MappingModes.ts for logic.

// Log-spiral palette warp — single source of truth for the colour Twist control.
//   index += arms * azimuth(turns) + twist * log(radius)
// Integer arms keep the atan(-x) branch cut seamless; log(r) makes the spiral
// scale-invariant (self-similar under zoom). Returns 0 when both knobs are off.
// NOTE: MandelTerrain inlines the same maths because it compiles into the mesh
// SDF library, which does not include this COLORING chunk — keep them in sync.
float gmt_colorSpiral(vec3 p, float twist, float arms) {
    if (abs(twist) <= 0.001 && abs(arms) <= 0.001) return 0.0;
    return arms * (atan(p.y, p.x) * INV_TAU) + twist * log(max(length(p), 1.0e-3));
}

// Blend modes: 0=Mix, 1=Add, 2=Multiply, 3=Overlay, 4+=Screen
vec3 blendColors(vec3 c1, vec3 c2, float opacity, float mode) {
    vec3 col = c1;

    switch(int(mode + 0.1)) {
    case 0: // Mix
        col = mix(c1, c2, opacity);
        break;
    case 1: // Add
        col = c1 + c2 * opacity;
        break;
    case 2: // Multiply
        col = c1 * mix(vec3(1.0), c2, opacity);
        break;
    case 3: { // Overlay
        vec3 check = step(0.5, c1);
        vec3 res = mix(2.0 * c1 * c2, 1.0 - 2.0 * (1.0 - c1) * (1.0 - c2), check);
        col = mix(c1, res, opacity);
    } break;
    default: // Screen
        col = 1.0 - (1.0 - c1) * (1.0 - c2 * opacity);
        break;
    }

    return col;
}

#ifdef LAYER3_ENABLED
float getLayer3Noise(vec3 p) {
    // With Turbulence, three samples (0-2) push the point about before the one that counts (3); without,
    // that one alone. ONE snoise in a loop the compiler cannot unroll: written out there were five, in
    // every program, whether the layer is used or not. @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
    float n = 0.0;
    vec3 warp = vec3(0.0);
    for (int i = uLayer3Turbulence > 0.001 ? 0 : 3; i < 4 + uOpaqueZero; i++) {
        n = snoise(i == 0 ? p : i == 1 ? p + vec3(12.4, 3.2, 1.1) : i == 2 ? p + vec3(7.8, 9.2, 4.3) : p + warp * uLayer3Turbulence);
        if (i == 0) warp.x = n; else if (i == 1) warp.y = n; else if (i == 2) warp.z = n;
    }
    return n;
}
#else
float getLayer3Noise(vec3 p) { return 0.0; }
#endif // LAYER3_ENABLED

vec3 getTextureColor(vec3 p, vec3 n, vec4 result) {
    float u = getMappingValue(uTextureModeU, p, result, n, 1.0);
    float v = getMappingValue(uTextureModeV, p, result, n, 1.0);
    vec2 uv = vec2(u, v) * uTextureScale + uTextureOffset;
    
    vec3 col = textureLod0(uTexture, uv).rgb;
    return applyTextureProfile(col, uTextureColorSpace);
}

// Lightweight coloring for volumetric glow
vec3 getGlowColor(vec3 p_fractal, vec4 result) {
    if (uGlowIntensity < 0.0001) return vec3(0.0);
    
    vec3 color = vec3(0.0);
    if (uGlowMode > 0.5) {
        color = uGlowColor;
    } else {
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 p1 = uColorFrame * p_fractal;
        float val1 = getMappingValue(uColorMode, p1, result, uColorFrame * n, uColorScale);
        float t1Raw = val1 * uColorScale + uColorOffset
                    + gmt_colorSpiral(p1, uColorTwist, uColorTwistArms);
        float t1Wrapped = fract(t1Raw);
        if (t1Raw < 0.0) t1Wrapped = 1.0 - t1Wrapped;
        
        float t1 = pow(t1Wrapped, uGradientBias);
        color = textureLod0(uGradientTexture, vec2(t1, 0.5)).rgb;
    }
    return color;
}
`,Wa=(e="")=>`
// ------------------------------------------------------------------
// POST PROCESSING (LINEAR ONLY)
// All fog, glow, and scatter code is feature-injected via addPostProcessLogic().
// Atmosphere feature: fog (distance + volumetric density) + glow
// Volumetric feature: scatter (god rays)
// ------------------------------------------------------------------
// It runs BEFORE the integrator, on the veil (main.ts, grep THE VEIL): rgb is the light added over the
// picture, a the share of the picture let through. A fog: veil = mix(veil, vec4(fogColor, 0.0), amount).
// A glow: veil.rgb += glow.
void applyPostProcessing(inout vec4 veil, float d, vec3 fogRad, vec3 glow, float volumetric, vec3 fogScatter) {

    // --- FEATURE INJECTION: POST-PROCESSING ---
    // Variables in scope: veil (modifiable; the picture itself is not there yet), d, fogRad (the fog's colour along the
    //   camera ray: env.ts fogRadiance, ADR-0097), glow, volumetric, fogScatter.
    // Uniforms available: uFogNear, uFogFar, uFogIntensity, uFogDensity,
    //   uFogColorLinear, uGlowIntensity, uEnvBackgroundStrength (the backdrop scale), MISS_DIST.
    ${e}

    // Tone Mapping is handled in the Display Shader
}
`,Ya=6371,Ka=1.5,Za=.2,Ja=.35,it=5,Qa=3,en=.8,tn=.25,on=Math.SQRT1_2+1e-6,$o=new Float64Array(it),Ho=new Float64Array(it),Xo=new Float64Array(it);for(let e=0;e<it;e++){const t=2**e,o=.6+1.13*e;$o[e]=1/t,Ho[e]=Math.cos(o)*t,Xo[e]=Math.sin(o)*t}const Le={EARTH_KM:Ya,LAYER_KM:Ka,WARP:en,DRIFT_Z:tn,GAP_DENSITY:Ja,FAR_DIFFUSE:Za,NMAX:on,OCTAVES:it,SHADOW_OCTAVES:Qa,OCT_A:$o,OCT_C:Ho,OCT_S:Xo},Ie=e=>Number.isInteger(e)?e.toFixed(1):String(e),Ot=e=>`float[](${Array.from(e,Ie).join(", ")})`;`${io.SHADOW_RGB.map(Ie).join(", ")}${io.BELT_RGB.map(Ie).join(", ")}${Ie(Le.EARTH_KM)}${Ie(Le.LAYER_KM)}${Ie(Le.WARP)}${Ie(Le.DRIFT_Z)}${Ie(Le.GAP_DENSITY)}${Ie(Le.FAR_DIFFUSE)}${Ie(Le.NMAX)}${Le.OCTAVES}${Le.SHADOW_OCTAVES}${Ot(Le.OCT_A)}${Ot(Le.OCT_C)}${Ot(Le.OCT_S)}${Ie(wa.LIMB_U)}`;const an=`
vec2 envOctUv(vec3 d) {
    d /= abs(d.x) + abs(d.y) + abs(d.z);
    vec2 q = d.y >= 0.0 ? d.xz : (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0);
    return q * 0.5 + 0.5;
}
vec3 envOctDir(vec2 uv) {
    vec2 f = uv * 2.0 - 1.0;
    vec3 d = vec3(f.x, 1.0 - abs(f.x) - abs(f.y), f.y);
    if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0);
    return normalize(d);
}
`,nn=(e="")=>`
// ------------------------------------------------------------------
// DIRECT LIGHTING INTEGRATOR (Multi-Bounce)
// ------------------------------------------------------------------

// Apply fog to environment samples (treat as being at fog far plane).
// dir = the direction the env was sampled along — the in-scatter colour is
// per-direction (fogRadiance, ADR-0097), so a fogged sky keeps its gradient.
//
// 'env' is always surface-received IRRADIANCE — the sky sample already scaled by
// uEnvStrength (every caller passes '... * uEnvStrength', or sampleMiss).
// So the WHOLE fog radiance is scaled by it in uFogLit, the custom Fog Color
// too (a visible fog keeps that colour as picked): fog TINTS the received
// irradiance without adding light the environment never gave. Unscaled, a little fog
// "switched the env light back on" with the dome dimmed (owner repro). @see docs/adr/0097
vec3 applyEnvFog(vec3 env, vec3 dir) {
    if (uFogIntensity < 0.001 || uFogFar >= 1000.0) return env;
    return mix(env, fogRadiance(dir, uFogLit), uFogIntensity);
}

// The environment's light arriving on a surface facing n, over pi: Direct's ambient (Stage H). The
// irradiance pass (chunks/envPasses.ts ENV_IRRADIANCE_FRAG) projects the lit Ground under the Sky,
// world frame, on nine spherical harmonics with the cosine lobe folded in; this sums them at n. A
// radiance, as the GetEnvMap(n, 1.0) it replaced (a uniform environment of radiance L gives L), but
// directional: an underside takes the Ground's light, a top the Sky's, as path tracing has them
// (within 1% on the Stage H balls). Nine texel reads, about 30 ALU. Clamped at 0: a band-limited sum
// can ring below 0 opposite a small bright patch. @see docs/adr/0148
vec3 envIrradiance(vec3 n) {
    vec3 e = texelFetch(uEnvIrradiance, ivec2(0, 0), 0).rgb
           + texelFetch(uEnvIrradiance, ivec2(1, 0), 0).rgb * n.y
           + texelFetch(uEnvIrradiance, ivec2(2, 0), 0).rgb * n.z
           + texelFetch(uEnvIrradiance, ivec2(3, 0), 0).rgb * n.x
           + texelFetch(uEnvIrradiance, ivec2(4, 0), 0).rgb * (n.x * n.y)
           + texelFetch(uEnvIrradiance, ivec2(5, 0), 0).rgb * (n.y * n.z)
           + texelFetch(uEnvIrradiance, ivec2(6, 0), 0).rgb * (3.0 * n.z * n.z - 1.0)
           + texelFetch(uEnvIrradiance, ivec2(7, 0), 0).rgb * (n.x * n.z)
           + texelFetch(uEnvIrradiance, ivec2(8, 0), 0).rgb * (n.x * n.x - n.y * n.y);
    return max(e, vec3(0.0));
}

// The roughness to hand GetEnvMap for a specular reflection's environment lookup along the mirror
// direction (Direct's split sum: the coat's albedo times the environment prefiltered around R).
// GetEnvMap reads the box-filtered mip at lod = roughness * maxMip, about 2 mips sharper than the
// GGX lobe. The box that matches the lobe's width is at about maxMip - 1.2 + 2 log2(roughness): the
// Stage H report (section 5) gives 1.3 from the lobe's half-maximum width, and 1.2 fits the GGX
// integral best at roughness 0.2-0.4. Past roughness ~0.4 that lod enters the last four mips, where
// the Sky and an image blend toward the environment's average colour (env.ts envSampleCore), so the
// lod is held to maxMip - 4.6 + 2.1 * roughness there, fitted under the Stage H sky. A metal ball's
// regions then read within 4% of the GGX integral at roughness 0.2-0.4 and within 10% up to 1,
// where the linear mapping read up to 1.9x at 0.8-1 and the matched lod alone up to 1.9x at 0.5-1
// (the top, which sees the dark zenith; debug/scratch/stage-h2/model_scan4.py, git-ignored). The
// Gradient ground has no such blend and takes the matched width whole. maxMip is the visible
// ground's: an image's own chain, else the 1024-wide overlay's, the width the Gradient's blur is
// measured against. GetEnvMap's own mapping stays: fogRadiance and the path tracer's backdrop blur
// assume it. Lookups along a sampled (VNDF) direction keep the plain roughness.
// @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
float envSpecRoughness(float roughness) {
    bool imageGround = uEnvSource < 0.5 && uUseEnvMap > 0.5;
    float maxMip = max(imageGround ? uEnvMaxMip : uEnvOverlayMaxMip, 1.0);
    float lod = maxMip - 1.2 + 2.0 * log2(max(roughness, 1.0e-4));
    if (imageGround || uEnvOverlayOn > 0.5) lod = min(lod, maxMip - 4.6 + 2.1 * roughness);
    return clamp(lod / maxMip, 0.0, 1.0);
}

// The octahedral map's encoding (envPasses.ts ENV_OCT_GLSL): the large Sun lights' highlight (step 5b).
${an}
// The environment for a reflection's miss ray, with fog and feature overrides, for the raymarched
// reflection block. The flat far-plane env fog spares the fraction covered by a self-fogged overlay
// (light spheres fog themselves by their own distance inside sampleMiss and report coverage via
// g_missSelfFogCover) — otherwise reflected emitters wipe to fog colour at full intensity even when
// they sit right next to the reflector. Fog-hoisted: takes the
// caller's precomputed fog radiance + weight instead of running the per-direction
// applyEnvFog -> fogRadiance -> env-sample chain per call site. fxc inlines that
// chain at EVERY call site (~260ms each cold, section 2.6.2) — the reflection block
// samples fog once at reflDir and shares it. fogW MUST be 0.0 when fog is inactive
// (callers replicate applyEnvFog's uFogIntensity/uFogFar gate).
vec3 sampleMissEnvPre(vec3 ro, vec3 rd, float roughness, vec3 throughput, vec3 fogRad, float fogW) {
    g_missSelfFogCover = 0.0;
    vec3 raw = sampleMiss(ro, rd, roughness);
    vec3 fogged = mix(raw, fogRad, fogW);
    return mix(fogged, raw, g_missSelfFogCover) * throughput;
}

vec3 calculateShading(vec3 ro, vec3 rd, float d, vec4 result, float stochasticSeed) {
    vec3 p_ray = ro + rd * d;
    vec3 p_fractal = p_ray + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;

    vec3 albedo, n, emission;
    float roughness;

    // 1. Primary Surface (the last argument: the camera's own hit, where the bumps apply)
    getSurfaceMaterial(p_ray, p_fractal, result, d, albedo, n, emission, roughness, true);

    vec3 v = normalize(-rd);

    // 2. Direct Light (Primary)
    vec3 directLighting = calculatePBRContribution(p_ray, n, v, albedo, roughness, stochasticSeed, true);
#ifdef SPECULAR_COOK_TORRANCE
    // The coat's energy at this surface, from the call above (pbr.ts): read now, as a raymarched
    // reflection's hit calls calculatePBRContribution again in step 5.
    vec3 ggxSpecAlbedo = g_ggxSpecAlbedo, ggxMsComp = g_ggxMsComp;
    float coatAlb = g_coatAlb;
    vec3 F0 = g_F0;   // mix(0.04 * Specular, albedo, Reflection), and its Thin Film
    vec3 coatPass = g_coatPass;
#endif

    // 3. Ambient Occlusion (Primary): how much of the environment this point sees. It shades the
    // environment's light only (step 8), so with Strength 0 it has nothing to shade and is skipped.
    float ao = 1.0;
    if (uEnvStrength > 0.001 || uAOAllLight > 0.5) ao = GetAO(p_ray, n, stochasticSeed);

    // 4. Fresnel & Reflection Setup. F is the share of the environment the coat reflects, and the
    // matte base takes what it leaves (step 7); Fspec is the reflection's weight, Specular included.
    float NdotV = max(0.0, dot(n, v));
#ifdef SPECULAR_COOK_TORRANCE
    // Cook-Torrance takes the path tracer's material split (pathtracer.ts, grep diffuseLayer): F0
    // carries Specular, and F is the GGX lobe's directional albedo (ggxLobeEnergy), multiple
    // scattering included, so a Specular 0 surface reflects nothing and its base loses nothing.
    // @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
    vec3 F = ggxSpecAlbedo;
    vec3 Fspec = F;
#else
    vec3 F0 = mix(vec3(0.04), albedo, surfMetal(n));
    // Schlick-Roughness: clamps grazing Fresnel so rough surfaces don't over-reflect
    // (distinct from per-light Schlick in PBR which uses HdotV for specular response).
    // The Legacy and Fast models scale the reflection by Specular after the fact, Fast not on metal
    // (SPEC_SCALE: features/lighting/index.ts), as the other two integrators.
    vec3 F = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - NdotV, 5.0);
    vec3 Fspec = F * SPEC_SCALE;
#endif

    // 5. Reflection, in two parts (step 8 treats them apart):
    //  - reflectionLighting: what a reflection ray TRACED (raymarched hits and the sky its misses
    //    see), its visibility already found by the trace;
    //  - envReflection: the environment looked up along the reflection with no trace, which the AO
    //    shades as it shades the ambient.
    vec3 reflectionLighting = vec3(0.0);
    vec3 envReflection = vec3(0.0);
    vec3 ambient = vec3(0.0);

    // Cache un-jittered reflection direction (reused for env fallback)
    vec3 reflDir = reflect(-v, n);

    // --- FEATURE INJECTION: REFLECTION EVALUATION ---
    // Variables in scope: p_ray, p_fractal, v, n, albedo, roughness, F0, F, Fspec, NdotV,
    //   reflDir, reflectionLighting and envReflection (outputs), stochasticSeed, d, uReflection, uSpecular;
    //   ggxMsComp under SPECULAR_COOK_TORRANCE
    // Functions available: GetEnvMap, applyEnvFog, sampleMissEnvPre, getSurfaceMaterial,
    //   calculatePBRContribution, getBlueNoise4, traceReflectionRay (if injected)
    ${e||`
        // --- REFLECTIONS OFF (default) ---
        // Fog wraps the raw env radiance before the surface response (Fspec) —
        // same treatment as the ENV-mode injection; the dome sits at the fog far plane.
        vec3 envColor = applyEnvFog(GetEnvMap(reflDir, envSpecRoughness(roughness)) * uEnvStrength, reflDir);
        envReflection = envColor * Fspec;
    `}

    // 5b. The large Sun lights' highlight on a smooth surface (a Softbox, Strip or Ring, under
    // roughness ${lo}: sunShapes.ts DIRECT_BAKED_SUN_ROUGH, where pbr.ts drops their own): their
    // shape, read along the reflection from the environment's bake of them, as the path tracer reads
    // every Sun from its own; a mirror showed a dot. The bake is copied onto a 512 x 512 octahedral
    // map (uEnvSunsOct, live while uEnvSunsOn: MaterialController, grep DIRECT_BAKED_SUN), read at the
    // mip that matches the GGX lobe (envSpecRoughness's mapping; the map's texel is ~0.2 of a mip
    // coarser than the 1024 equirect's at its equator, and it has no rough-end average). It is
    // environment light to the path tracer, and the AO is Direct's visibility for that (step 8): a
    // shadow handed out of the light loop cost ~0.05 s of cold compile. @see docs/adr/0148
    vec3 sunsHighlight = vec3(0.0);
    if (uEnvSunsOn > 0.5 && roughness < ${lo.toFixed(2)}) {
        float sunsLod = clamp(9.0 - 1.2 - 0.2 + 2.0 * log2(max(roughness, 1.0e-4)), 0.0, 9.0);
        sunsHighlight = textureLod(uEnvSunsOct, envOctUv(uEnvRotationMatrix * reflDir), sunsLod).rgb * uEnvSunsScale * Fspec;
    }

    // 6. Rim
    float fresnelTerm = pow(1.0 - NdotV, uRimExponent);
    vec3 rimColor = uRimColor * fresnelTerm * surfRim(n);

    // 7. Ambient IBL — the environment acting as a dome light, its cosine-weighted
    // irradiance at n (envIrradiance). Fog wraps the raw irradiance BEFORE the surface
    // response (kD·albedo): in heavy fog the dome light reaching a surface dims/tints
    // toward the fog colour, matching the fogged sky behind it — otherwise surfaces glow
    // unfogged against the fog. (applyEnvFog is identity when fog is off.)
    if (uEnvStrength > 0.001) {
        vec3 envIrr = applyEnvFog(envIrradiance(n) * uEnvStrength, n);
        vec3 kD = (vec3(1.0) - F) * (1.0 - surfMetal(n));   // Cook-Torrance: (1 - specAlbedo), as path traced
        ambient = kD * albedo * envIrr * uDiffuse;
    }

    // 8. Compose. AO is the environment's visibility, so it shades the environment's light only:
    // the ambient, the untraced environment reflection and the large Suns' baked highlight (5b, the
    // environment's to the path tracer). The lights (their own shadows), the
    // traced reflection, the rim and emission are left as they are; path tracing has no AO at all.
    // AO Tint: black = classic darkening. Custom color = tinted occlusion. @see docs/adr/0148
    vec3 aoTerm = mix(uAOColor, vec3(1.0), ao);
#ifdef SPECULAR_COOK_TORRANCE
    // The Coat (pbr.ts, grep coatPass): the environment's light on the surface under it is what the
    // coat passes (directLighting has it already), and the coat's own reflection of the environment,
    // at its roughness, joins the part the AO shades. Read without the base filter (the bicubic near
    // mip 0) and unfogged: as GetEnvMap it cost 0.29 s of Direct's cold compile, and fogging it would
    // inline a second fogRadiance chain (~0.26 s, sampleMissEnvPre's note). Sharing GetEnvMap's call
    // in a loop with the base's lookup cost +1.8 s (paired benches, 2026-12-21).
    vec3 coatEnv = vec3(0.0);
    if (coatAlb > 0.0) coatEnv = envSampleCore(reflDir, envSpecRoughness(max(uCoatRoughness, 0.04)), false) * (uEnvStrength * coatAlb);
    reflectionLighting *= coatPass;
    ambient = ambient * coatPass;
    envReflection = envReflection * coatPass + coatEnv;
    sunsHighlight *= coatPass;
#endif
    // An old Direct scene (ao.aoAllLight) keeps the AO on everything, as it was lit.
    return (directLighting + reflectionLighting + rimColor + emission) * mix(vec3(1.0), aoTerm, uAOAllLight) + (ambient + envReflection + sunsHighlight) * aoTerm;
}
`,Nt=`
// Uniforms are auto-generated by Schema

// R2 Quasi-Random Sequence (Martin Roberts, 2018)
// Uses the plastic constant for optimal 2D coverage — no directional bias.
// PHI_2D ≈ 1.32472 is the unique real root of x³ = x + 1.
const float R2_A1 = 0.7548776662466927;  // 1/PHI_2D
const float R2_A2 = 0.5698402909980532;  // 1/PHI_2D²

vec4 getBlueNoise4(vec2 screenCoord) {
    vec2 res = max(uBlueNoiseResolution, vec2(64.0));

    // 1. R2 Temporal Offset — shifts texture uniformly in 2D each frame
    float time = float(uFrameCount);
    vec2 temporalOffset = vec2(
        fract(time * R2_A1),
        fract(time * R2_A2)
    );

    // 2. Spatial Lookup with Temporal Offset
    vec2 uv = mod(screenCoord + temporalOffset * res, res) / res;

    // 3. Fetch RGBA Blue Noise (each channel independently distributed)
    vec4 blue = textureLod(uBlueNoiseTexture, uv, 0.0);

    // 4. Channel-Wise Temporal Animation for accumulation convergence
    float frameOffset  = time * R2_A1;
    float frameOffsetG = time * R2_A2;
    float frameOffsetB = time * (R2_A1 + R2_A2);
    float frameOffsetA = time * (R2_A1 * R2_A2);

    return vec4(
        fract(blue.r + frameOffset),
        fract(blue.g + frameOffsetG),
        fract(blue.b + frameOffsetB),
        fract(blue.a + frameOffsetA)
    );
}

float getBlueNoise(vec2 screenCoord) {
    return getBlueNoise4(screenCoord).r;
}

// Stable blue noise for DOF - does not animate with frame count
// This prevents screen shake during navigation while still providing good distribution
vec4 getStableBlueNoise4(vec2 screenCoord) {
    vec2 res = max(uBlueNoiseResolution, vec2(64.0));
    vec2 uv = mod(screenCoord, res) / res;
    return textureLod(uBlueNoiseTexture, uv, 0.0);
}

// ------------------------------------------------------------------
// QMC SAMPLER — every random number the path tracer draws, and the lens sample
// ------------------------------------------------------------------
// qmc2(dim) returns two uniform numbers in [0,1) for one DECISION of this pixel's
// current sample. Each decision asks with its own dimension id (QMC_LENS, and the
// path tracer's per-bounce ids), and no two ids share a number: path-traced light is
// an integral over all of them at once, and two decisions fed the same number
// integrate over a slice of it, converging to a different picture. That is what the
// path tracer did until 2026-12: the light pick, Russian roulette and the lens radius
// read one blue-noise value, the Sobol bounce seed reused one index at every bounce,
// and fract(x * 1.618) warped three of its numbers off uniform.
//
// Construction: Owen-scrambled Sobol' (Burley 2020, "Practical Hash-based Owen
// Scrambling") — dims 0 and 1, the index shuffled per id, which is Burley's padding
// — plus a per-pixel blue-noise Cranley-Patterson shift (Georgiev & Fajardo 2016),
// so one sample's error is blue noise across the screen and successive samples of a
// pixel are stratified.
//
// The scramble is salted with uFrameCount - index, which must be constant through one
// accumulation, or the samples are as good as plain random (3 times the error at 256 of
// them for a lens): uFrameCount advances once per SAMPLE, in bands too
// (FractalEngine.pipelineRender). It is new for every picture, every exported frame and
// every frame while moving (index 0).
// @assumption qmcSobolD1 equals the 32-step direction-number generator it replaced
//   (checked bit-exact on 2M indices, 2026-12-17; no standing test).
const int QMC_LENS = 0;

uint qmcReverseBits(uint b) {
    b = (b << 16u) | (b >> 16u);
    b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u);
    b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u);
    b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u);
    b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u);
    return b;
}

uint qmcHash(uint x) {   // lowbias32 (Wellons)
    x ^= x >> 16u; x *= 0x7feb352du;
    x ^= x >> 15u; x *= 0x846ca68bu;
    x ^= x >> 16u;
    return x;
}

// Laine-Karras permutation with Burley's constants: each bit flips by a hash of
// the bits BELOW it. On bit-reversed digits that is an Owen scramble.
uint qmcLKPermute(uint x, uint seed) {
    x += seed;
    x ^= x * 0x6c50b47cu;
    x ^= x * 0xb82f1e52u;
    x ^= x * 0xc7afe638u;
    x ^= x * 0x8d22f6e6u;
    return x;
}

// Sobol' dimension 1 of the index whose bit-reverse is ri. Its generator is
// Pascal's triangle mod 2, so output digit q is the XOR of the index digits whose
// position contains q as a bit subset (Lucas): a superset transform, five
// shift-mask steps in place of the 32-step direction-number loop.
uint qmcSobolD1(uint ri) {
    uint y = ri;
    y ^= (y << 1u) & 0xAAAAAAAAu;
    y ^= (y << 2u) & 0xCCCCCCCCu;
    y ^= (y << 4u) & 0xF0F0F0F0u;
    y ^= (y << 8u) & 0xFF00FF00u;
    y ^= (y << 16u) & 0xFFFF0000u;
    return y;
}

// This pixel's sample number, from 0. uBlendFactor is exactly 1/(n+1) for the
// (n+1)-th sample in every accumulation mode (RenderPipeline.render, the band
// scheduler's pass blend, WorkerExporter), so it advances once per sample even
// when the picture is drawn in bands.
uint qmcSampleIndex() {
    return uint(1.0 / max(uBlendFactor, 1.0e-7) + 0.5) - 1u;
}

vec2 qmc2(int dim) {
    uint index = qmcSampleIndex();
    uint seed = qmcHash(uint(dim) * 0x9E3779B9u ^ qmcHash(uint(uFrameCount) - index));
    // Shuffled index, kept bit-reversed: reversed, it IS Sobol' dimension 0.
    uint ri = qmcLKPermute(qmcReverseBits(index), seed);
    uint x = qmcReverseBits(qmcLKPermute(qmcReverseBits(ri), qmcHash(seed ^ 0x68bc21ebu)));
    uint y = qmcReverseBits(qmcLKPermute(qmcReverseBits(qmcSobolD1(ri)), qmcHash(seed ^ 0x02e5be93u)));
    vec2 u = vec2(float(x >> 8u), float(y >> 8u)) * (1.0 / 16777216.0);

    // Per-pixel shift: a stable blue-noise texel, at an R2-spaced offset per id.
    vec2 res = max(uBlueNoiseResolution, vec2(64.0));
    vec2 off = floor(fract(float(dim) * vec2(R2_A1, R2_A2)) * res);
    vec4 bn = textureLod(uBlueNoiseTexture, mod(gl_FragCoord.xy + off, res) / res, 0.0);
    return fract(u + ((dim & 1) == 0 ? bn.rg : bn.ba));
}
`;class sn{constructor(t){Q(this,"defines",new Map);Q(this,"uniforms",new Map);Q(this,"preDEFunctions",[]);Q(this,"postDEFunctions",[]);Q(this,"integrators",[]);Q(this,"headers",[]);Q(this,"preambles",[]);Q(this,"postMapCode",[]);Q(this,"postDistCode",[]);Q(this,"materialLogic",[]);Q(this,"compositeLogic",[]);Q(this,"missLogic",[]);Q(this,"volumeBody",[]);Q(this,"volumeFinalize",[]);Q(this,"postProcessLogic",[]);Q(this,"shadingReflectionCode",[]);Q(this,"needsShading",!1);Q(this,"pathMedium",!1);Q(this,"pathMediumClaimed",!1);Q(this,"perIterInject",[]);Q(this,"formulaLoopBody","");Q(this,"formulaInit","");Q(this,"formulaDist","");Q(this,"distOverrideInit","");Q(this,"distOverrideInLoopFull","");Q(this,"distOverrideInLoopGeom","");Q(this,"distOverridePostFull","");Q(this,"distOverridePostGeom","");Q(this,"useRotation",!0);Q(this,"renderMode","Direct");Q(this,"isLite",!1);Q(this,"precisionMode",0);Q(this,"maxLights",0);Q(this,"enableRefine",!1);Q(this,"numericDE",!1);Q(this,"is4D",!1);Q(this,"physicsRayGen",`
    // Standard Linear Projection
    vec2 uv = vUv * 2.0 - 1.0;
    vec3 rd = normalize(uCamForward + uv.x * uCamBasisX + uv.y * uCamBasisY);
    `);this.variant=t}setRotation(t){this.useRotation=t}setRenderMode(t){this.renderMode=t}setQuality(t,o){this.isLite=t,this.precisionMode=o}enableRefinement(t){this.enableRefine=t}enableNumericDE(t){this.numericDE=t}enableIs4D(t){this.is4D=t}setMaxLights(t){this.maxLights=t}kernelFeatures(){return{refine:this.enableRefine,numericDE:this.numericDE}}deMasterOptions(t){return{loopInit:this.formulaInit,perIterInject:this.perIterInject.join(`
`),distOverrideInit:this.distOverrideInit,distOverrideInLoopFull:this.distOverrideInLoopFull,distOverrideInLoopGeom:this.distOverrideInLoopGeom,distOverridePostFull:this.distOverridePostFull,distOverridePostGeom:this.distOverridePostGeom,postMapCode:this.postMapCode.join(`
`),postDistCode:this.postDistCode.join(`
`),kernel:t,is4D:this.is4D}}addDefine(t,o="1"){this.defines.set(t,o)}addUniform(t,o,a){this.uniforms.set(t,{type:o,arraySize:a})}addHeader(t){this.headers.push(t)}addPreamble(t){this.preambles.includes(t)||this.preambles.push(t)}addFunction(t){this.preDEFunctions.includes(t)||this.preDEFunctions.push(t)}addPostDEFunction(t){this.postDEFunctions.includes(t)||this.postDEFunctions.push(t)}addIntegrator(t){this.integrators.includes(t)||this.integrators.push(t)}addDeferredIntegrator(t){this.integrators.push(t)}enablePathMedium(){this.pathMedium=!0}claimPathMedium(){return this.pathMediumClaimed=this.pathMedium,this.pathMedium}setFormula(t,o,a){this.formulaLoopBody=t,this.formulaInit=o,this.formulaDist=a}setDistOverride(t){this.distOverrideInit=t.init??"",this.distOverrideInLoopFull=t.inLoopFull??"",this.distOverrideInLoopGeom=t.inLoopGeom??"",this.distOverridePostFull=t.postFull??"",this.distOverridePostGeom=t.postGeom??""}addPerIterInject(t){t&&this.perIterInject.push(t)}addMaterialLogic(t){this.materialLogic.push(t)}addPostMapCode(t){this.postMapCode.push(t)}addPostDistCode(t){this.postDistCode.push(t)}addPostProcessLogic(t){this.postProcessLogic.push(t)}requestShading(){this.needsShading=!0}addShadingLogic(t){this.shadingReflectionCode.push(t)}addCompositeLogic(t){this.compositeLogic.push(t)}addMissLogic(t){this.missLogic.push(t)}buildMissHandler(){return`
// Coverage [0..1] of the last sampleMiss() ray by an overlay that already fogged
// ITSELF by its own distance (light spheres). The flat far-plane env fog that
// callers apply (the fog mix in sampleMissEnvPre) reads this to SPARE that fraction —
// otherwise a near emitter seen in a reflection is wiped to pure fog colour at
// full fog intensity (it isn't at the far plane). Callers reset before the call;
// injections that self-fog set it.
float g_missSelfFogCover = 0.0;

// Strength scales the SKY SAMPLE ONLY — injected overlays (light spheres) mix in
// unscaled, physical emitter colour on top, matching the primary-view composite (a
// light's brightness must not track the environment's Strength slider).
vec3 sampleMiss(vec3 ro, vec3 rd, float roughness) {
    vec3 env = GetEnvMap(rd, roughness) * uEnvStrength;

    // --- FEATURE INJECTION: MISS RAY OVERRIDE ---
    ${this.missLogic.join(`
`)}

    return env;
}
`}addVolumeTracing(t,o){t&&this.volumeBody.push(t),o&&this.volumeFinalize.push(o)}buildDefinesString(){let t="";return this.defines.forEach((o,a)=>{t+=`#define ${a} ${o}
`}),t}buildUniformsString(){let t=Ga+`
`;return this.uniforms.forEach((o,a)=>{o.arraySize?t+=`uniform ${o.type} ${a}[${o.arraySize}];
`:t+=`uniform ${o.type} ${a};
`}),t}buildMeshSDFLibrary(){let t="";this.uniforms.forEach((s,r)=>{s.arraySize?t+=`uniform ${s.type} ${r}[${s.arraySize}];
`:t+=`uniform ${s.type} ${r};
`});const o=vo(this.formulaLoopBody,this.formulaDist,this.deMasterOptions({})),a=`
${Yt}
${Kt}

float getLength(vec3 p) { return length(p); }

void applyPreRotation(inout vec3 p) {}
void applyPostRotation(inout vec3 p) {}
void applyWorldRotation(inout vec3 p) {}

${zo("_")}
`;return`
#define MAX_HARD_ITERATIONS 100

// Math constants shared with the main renderer (PI, TAU, INV_TAU, INV_PI, phi)
${Bo}

${rt}

// Stub uniforms required by DE_MASTER generated code (map + mapDist reference these;
// only mapDist is called in the mesh SDF path but both functions must compile).
// Any uniform referenced by features' perIterInject injections also goes here.
uniform vec3  uSceneOffsetLow;
uniform vec3  uSceneOffsetHigh;
uniform vec3  uCameraPosition;
uniform float uColorIter;
uniform float uColorMode;
uniform float uColorMode2;
uniform float uUseTexture;
uniform float uTextureModeU;
uniform float uTextureModeV;
uniform float uBurningEnabled;

// Feature-injected uniforms (e.g. weave bank params from the weave feature's Mesh inject)
${t}

// Precision offset stub — mesh SDF operates in local space (no camera offset needed)
vec3 applyPrecisionOffset(vec3 p, vec3 lo, vec3 hi) { return p; }

// Base mesh helpers (sphereFold, boxFold, getLength, rotation stubs, snoise)
${a}

// Preambles from feature inject() calls (e.g. SHARED_TRANSFORMS_GLSL from Geometry)
${this.preambles.join(`
`)}

// Pre-DE functions (formula functions, incl. fused weave slot fns)
${this.preDEFunctions.join(`
`)}

// Distance estimator — generates map(vec3 p) -> vec4 and mapDist(vec3 p) -> float
${o}

// Mesh SDF entry point — wraps mapDist() which is a pure function of position
float formulaDE(vec3 pos) {
    return mapDist(pos);
}
`}buildFragment(){if(this.variant==="Mesh")return this.buildMeshSDFLibrary();const t=this.buildDefinesString(),o=this.buildUniformsString(),a=this.headers.join(`
`),s=this.preambles.join(`
`),r=this.preDEFunctions.join(`
`),n=this.postDEFunctions.join(`
`);if(this.needsShading){const f=this.shadingReflectionCode.join(`
`);this.integrators.push(nn(f))}const i=this.integrators.map(f=>typeof f=="function"?f():f).join(`
`),l=_a(this.useRotation),m=vo(this.formulaLoopBody,this.formulaDist,this.deMasterOptions(this.kernelFeatures()));if(this.variant==="Physics")return`
${t}
${o}
${l}
${Nt}
${Bt}
${a}
${s}
${r}
${m}


bool traceScene(vec3 ro, vec3 rd, out float d, out vec4 result) {
    d = 0.0;
    result = vec4(0.0);

    // 1. Bounding Sphere
    vec3 sphereCenter = -(uSceneOffsetHigh + uSceneOffsetLow);
    vec2 bounds = intersectSphere(ro - sphereCenter, rd, BOUNDING_RADIUS);
    if (bounds.x > bounds.y) return false;
    
    d = max(0.0, bounds.x);
    
    int limit = 100; // Reduced from uMaxSteps for faster probing
    float maxMarch = 100.0; // Reduced max distance
    
    vec4 h = vec4(0.0);

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= limit) break;

        vec3 p = ro + rd * d;
        h = map(p + uCameraPosition);
        
        // Simple hit detection (no refinement)
        float distFromFractalOrigin = length(p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh);
        float floatPrecision = max(1.0e-5, distFromFractalOrigin * 1.0e-5);
        
        if (h.x < floatPrecision) {
            result = h;
            return true;
        }
        
        // Simple step advance (fixed step size)
        d += max(h.x, floatPrecision * 0.5) * 0.9;
        
        if (d > maxMarch) break;
    }
    
    return false;
}


layout(location = 0) out vec4 pc_fragColor;

void main() {
    ${this.physicsRayGen}

    vec3 ro = vec3(0.0);
    float d = 0.0;
    vec4 result = vec4(0.0);

    bool hit = traceScene(ro, rd, d, result);

    if (hit) {
        pc_fragColor = vec4(d, 0.0, 0.0, 1.0);
    } else {
        pc_fragColor = vec4(-1.0, 0.0, 0.0, 1.0);
    }
}
`;if(this.variant==="Histogram"){const f=zt({precisionMode:this.precisionMode}),S=go();return`
${t}
${o}
${l}
${Nt}
${Bt}
${a}
${s}
${r}
${m}
${n}

${f}
${S}
${Vo}

layout(location = 0) out vec4 pc_fragColor;

void main() {
    vec3 ro, rd, roClean, rdClean;
    float stochasticSeed;
    getCameraRay(vUv, ro, rd, stochasticSeed, roClean, rdClean);

    vec3 glow = vec3(0.0);
    vec3 fogScatter = vec3(0.0);
    float volumetric = 0.0;
    float d = 0.0;
    vec4 result = vec4(0.0);

    bool hit = traceScene(ro, rd, d, result, glow, 0.0, volumetric, fogScatter);

    if (hit) {
        // The layer the histogram shows (coloring/layerUniforms.ts syncHistogramLayer): its mapping, with
        // what the surface's own shading would hand it.
        vec3 p = ro + rd * d;
        vec3 p_fractal = p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;
        vec4 orbit = uHistogramLayer > 1 ? mapInput(uHistogramMode, result) : result;

        vec3 n = surfaceNormal(p, p_fractal, d * 0.001, true);
        if (abs(uHistogramMode - 20.0) < 0.1) g_surface.w = getLayer3Noise(p_fractal * uLayer3Scale) * 0.5 + 0.5;

        float val = getMappingValue(uHistogramMode, uHistogramFrame * p_fractal, orbit, uHistogramFrame * n, 1.0);

        pc_fragColor = vec4(val, 0.0, 0.0, 1.0);
    } else {
        pc_fragColor = vec4(-1.0, 0.0, 0.0, 1.0);
    }
}
`}const p=Va(this.materialLogic.join(`
`)),u=this.renderMode==="PathTracing",d=u?"":this.buildMissHandler(),g=zt({isMobile:this.isLite,enableGlow:!0,precisionMode:this.precisionMode,volumeBodyCode:this.volumeBody.join(`
`),volumeFinalizeCode:this.volumeFinalize.join(`
`),kernel:this.kernelFeatures(),groundPlane:!0,...this.pathMediumClaimed?{volumeStepWeight:Ca}:{}}),b=u?zt({isMobile:this.isLite,precisionMode:this.precisionMode,functionName:"traceSceneLean",footprintFromCamera:!this.numericDE,groundPlane:!0}):"",y=Ha(u,this.maxLights,this.compositeLogic.join(`
`),u&&this.pathMediumClaimed),v=go(this.renderMode),E=Wa(this.postProcessLogic.join(`
`));return`
${t}
${o}
${u?Ea(o):""}
${a}
${l}
${Nt}
${Bt}

${s}

${r}

${m}

${n}

${p}

${d}

${v}

${g}
${b}

${i}

${E}
${y}
`}}class rn{static generateFragmentShader(t){return this.buildShader(t,"Main")}static generatePhysicsShader(t){return this.buildShader(t,"Physics")}static generateHistogramShader(t){return this.buildShader(t,"Histogram")}static generateMeshSDFLibrary(t){return this.buildShader(t,"Mesh")}static buildShader(t,o){const a=new sn(o),s=t.lighting,n=(s==null?void 0:s.ptEnabled)!==!1&&(t.renderMode==="PathTracing"||(s==null?void 0:s.renderMode)===1);a.setRenderMode(n?"PathTracing":"Direct");const i=t.quality||{};return a.setQuality(i.precisionMode===1,i.precisionMode??0),_o.getAll().forEach(m=>{m.inject&&m.inject(a,t,o)}),a.buildFragment()}}class vt{constructor(t=65536){Q(this,"data");Q(this,"length");this.data=new Float32Array(t),this.length=0}push3(t,o,a){if(this.length+3>this.data.length){const s=this.data.length*2,r=new Float32Array(s);r.set(this.data),this.data=r}this.data[this.length++]=t,this.data[this.length++]=o,this.data[this.length++]=a}trim(){return this.data.subarray(0,this.length)}}class qo{constructor(t=65536){Q(this,"data");Q(this,"length");this.data=new Uint32Array(t),this.length=0}push3(t,o,a){if(this.length+3>this.data.length){const s=this.data.length*2,r=new Uint32Array(s);r.set(this.data),this.data=r}this.data[this.length++]=t,this.data[this.length++]=o,this.data[this.length++]=a}trim(){return this.data.subarray(0,this.length)}}function Ve(e,t,o,a,s){return o=o|0,a=a|0,s=s|0,o=o<0?0:o>=t?t-1:o,a=a<0?0:a>=t?t-1:a,s=s<0?0:s>=t?t-1:s,e[(s*t+a)*t+o]}function We(e,t,o,a,s){const r=Math.floor(o),n=Math.floor(a),i=Math.floor(s),l=o-r,m=a-n,p=s-i,u=Ve(e,t,r,n,i),d=Ve(e,t,r+1,n,i),g=Ve(e,t,r,n+1,i),b=Ve(e,t,r+1,n+1,i),y=Ve(e,t,r,n,i+1),v=Ve(e,t,r+1,n,i+1),E=Ve(e,t,r,n+1,i+1),f=Ve(e,t,r+1,n+1,i+1),S=u*(1-l)+d*l,C=g*(1-l)+b*l,j=y*(1-l)+v*l,I=E*(1-l)+f*l,R=S*(1-m)+C*m,L=j*(1-m)+I*m;return R*(1-p)+L*p}function xo(e,t,o,a,s){const n=We(e,t,o+.5,a,s)-We(e,t,o-.5,a,s),i=We(e,t,o,a+.5,s)-We(e,t,o,a-.5,s),l=We(e,t,o,a,s+.5)-We(e,t,o,a,s-.5),m=Math.sqrt(n*n+i*i+l*l);if(m<1e-10)return[0,1,0];const p=1/m;return[n*p,i*p,l*p]}function we(e,t,o,a){return o+(e+.5)/t*(a-o)}function Je(e,t,o,a){return(e-o)/(a-o)*t-.5}const gt=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];function Wo(e,t,o){if(e.length===0)return null;let a=0,s=0,r=0;for(let L=0;L<e.length;L++)a+=e[L].point[0],s+=e[L].point[1],r+=e[L].point[2];const n=1/e.length;a*=n,s*=n,r*=n;let i=0,l=0,m=0,p=0,u=0,d=0,g=0,b=0,y=0;for(let L=0;L<e.length;L++){const G=e[L].normal,h=e[L].point,c=G[0]*h[0]+G[1]*h[1]+G[2]*h[2];i+=G[0]*G[0],l+=G[0]*G[1],m+=G[0]*G[2],p+=G[1]*G[1],u+=G[1]*G[2],d+=G[2]*G[2],g+=G[0]*c,b+=G[1]*c,y+=G[2]*c}const v=.01;i+=v,p+=v,d+=v,g+=v*a,b+=v*s,y+=v*r;const E=i*(p*d-u*u)-l*(l*d-u*m)+m*(l*u-p*m);let f,S,C;if(Math.abs(E)<1e-6)f=a,S=s,C=r;else{const L=1/E;f=L*(g*(p*d-u*u)-l*(b*d-u*y)+m*(b*u-p*y)),S=L*(i*(b*d-u*y)-g*(l*d-u*m)+m*(l*y-b*m)),C=L*(i*(p*y-b*u)-l*(l*y-b*m)+g*(l*u-p*m))}const j=(o[0]-t[0])*.1,I=(o[1]-t[1])*.1,R=(o[2]-t[2])*.1;return f=Math.max(t[0]-j,Math.min(o[0]+j,f)),S=Math.max(t[1]-I,Math.min(o[1]+I,S)),C=Math.max(t[2]-R,Math.min(o[2]+R,C)),[f,S,C]}let Qt=!1;function ln(){Qt=!0}function bo(){Qt=!1}function yo(){return new Promise(e=>setTimeout(e,0)).then(()=>{if(Qt)throw new Error("CANCELLED")})}async function cn(e,t,o,a,s,r=()=>{}){const n=t-1;r("contouring",0);const i=new Map,l=new vt(8192),m=new vt(8192);let p=0;for(let I=0;I<n;I++){I&7||(r("contouring",Math.round(40*I/n)),await yo());for(let R=0;R<n;R++)for(let L=0;L<n;L++){const G=e[(I*t+R)*t+L],h=G>=0,c=[G,e[(I*t+R)*t+L+1],e[(I*t+(R+1))*t+L],e[(I*t+(R+1))*t+L+1],e[((I+1)*t+R)*t+L],e[((I+1)*t+R)*t+L+1],e[((I+1)*t+(R+1))*t+L],e[((I+1)*t+(R+1))*t+L+1]];let _=!1;for(let M=1;M<8;M++)if(c[M]>=0!==h){_=!0;break}if(!_)continue;const F=[];for(let M=0;M<12;M++){const z=gt[M],w=c[z[0]],O=c[z[1]];if(w>=0==O>=0)continue;const A=L+(z[0]&1),P=R+(z[0]>>1&1),$=I+(z[0]>>2&1),X=L+(z[1]&1),H=R+(z[1]>>1&1),V=I+(z[1]>>2&1);let U=A,K=P,J=$,ae=X,ee=H,te=V,re=w;for(let Y=0;Y<8;Y++){const oe=(U+ae)*.5,ce=(K+ee)*.5,se=(J+te)*.5,Z=We(e,t,oe,ce,se);Z>=0==re>=0?(U=oe,K=ce,J=se,re=Z):(ae=oe,ee=ce,te=se)}const ie=(U+ae)*.5,le=(K+ee)*.5,ve=(J+te)*.5,W=xo(e,t,ie,le,ve);F.push({point:[we(ie,t,o[0],a[0]),we(le,t,o[1],a[1]),we(ve,t,o[2],a[2])],normal:W})}if(F.length===0)continue;const k=[we(L,t,o[0],a[0]),we(R,t,o[1],a[1]),we(I,t,o[2],a[2])],B=[we(L+1,t,o[0],a[0]),we(R+1,t,o[1],a[1]),we(I+1,t,o[2],a[2])],T=Wo(F,k,B);if(!T)continue;const N=xo(e,t,Je(T[0],t,o[0],a[0]),Je(T[1],t,o[1],a[1]),Je(T[2],t,o[2],a[2])),D=(I*n+R)*n+L;i.set(D,p),l.push3(T[0],T[1],T[2]),m.push3(N[0],N[1],N[2]),p++}}if(r("contouring",50),console.log("DC: "+p+" vertices from "+i.size+" cells"),p===0)return{positions:new Float32Array(0),normals:new Float32Array(0),indices:new Uint32Array(0),vertexCount:0,faceCount:0};const u=new qo(8192),d=new Set;let g=0,b=0,y=0;const v=i.size,E=Array.from(i.entries());for(let I=0;I<E.length;I++){E[I][1];const R=E[I][0];y++;const L=R%n,G=(R/n|0)%n,h=R/(n*n)|0;for(let c=0;c<12;c++){const _=gt[c],F=L+(_[0]&1),k=G+(_[0]>>1&1),B=h+(_[0]>>2&1),T=L+(_[1]&1),N=G+(_[1]>>1&1),D=h+(_[1]>>2&1),M=e[(B*t+k)*t+F],z=e[(D*t+N)*t+T];if(M>=0==z>=0)continue;let w;const O=Math.min(F,T),A=Math.min(k,N),P=Math.min(B,D);F!==T?w=0:k!==N?w=1:w=2;const $=(P*t+A)*t*4+O*4+w;if(d.has($))continue;d.add($),g++;const X=(w+1)%3,H=(w+2)%3,V=[O,A,P],U=[-1,-1,-1,-1];let K=!0;for(let ae=0;ae<4;ae++){const ee=[V[0],V[1],V[2]];if(ee[X]-=ae&1?0:1,ee[H]-=ae&2?0:1,ee[0]<0||ee[1]<0||ee[2]<0||ee[0]>=n||ee[1]>=n||ee[2]>=n){K=!1;break}const te=(ee[2]*n+ee[1])*n+ee[0],re=i.get(te);if(re===void 0){K=!1;break}U[ae]=re}if(!K){b++;continue}const J=M>=0;U[0]!==U[1]&&U[0]!==U[3]&&U[1]!==U[3]&&(J?u.push3(U[0],U[3],U[1]):u.push3(U[0],U[1],U[3])),U[0]!==U[2]&&U[0]!==U[3]&&U[2]!==U[3]&&(J?u.push3(U[0],U[2],U[3]):u.push3(U[0],U[3],U[2]))}y&4095||(r("contouring",50+Math.round(50*y/v)),await yo())}r("contouring",100),console.log("DC: "+g+" sign-change edges, "+b+" dropped (boundary), "+u.length/3+" faces");const f=l.trim(),S=m.trim(),C=u.trim(),j=Math.floor(u.length/3);return{positions:f,normals:S,indices:C,vertexCount:p,faceCount:j}}let eo=!1;function un(){eo=!0}function So(){eo=!1}function Ut(){return new Promise(e=>setTimeout(e,0)).then(()=>{if(eo)throw new Error("CANCELLED")})}class fn{constructor(t,o=8,a=1){Q(this,"N");Q(this,"blockSize");Q(this,"defaultValue");Q(this,"blocksPerAxis");Q(this,"blockCellCount");Q(this,"blocks");Q(this,"allocatedCount");this.N=t,this.blockSize=o,this.defaultValue=a,this.blocksPerAxis=Math.ceil(t/o),this.blockCellCount=o*o*o,this.blocks=new Map,this.allocatedCount=0}blockKey(t,o,a){return(a*this.blocksPerAxis+o)*this.blocksPerAxis+t}allocateBlock(t,o,a){const s=this.blockKey(t,o,a);if(!this.blocks.has(s)){const r=new Float32Array(this.blockCellCount);r.fill(this.defaultValue),this.blocks.set(s,r),this.allocatedCount++}return this.blocks.get(s)}hasBlock(t,o,a){return this.blocks.has(this.blockKey(t,o,a))}set(t,o,a,s){const r=this.blockSize,n=t/r|0,i=o/r|0,l=a/r|0,m=this.allocateBlock(n,i,l),p=t-n*r,u=o-i*r,d=a-l*r;m[(d*r+u)*r+p]=s}get(t,o,a){if(t<0||o<0||a<0||t>=this.N||o>=this.N||a>=this.N)return this.defaultValue;const s=this.blockSize,r=t/s|0,n=o/s|0,i=a/s|0,l=this.blockKey(r,n,i),m=this.blocks.get(l);if(!m)return this.defaultValue;const p=t-r*s,u=o-n*s,d=a-i*s;return m[(d*s+u)*s+p]}lerp(t,o,a){const s=Math.floor(t),r=Math.floor(o),n=Math.floor(a),i=t-s,l=o-r,m=a-n,p=this.get(s,r,n),u=this.get(s+1,r,n),d=this.get(s,r+1,n),g=this.get(s+1,r+1,n),b=this.get(s,r,n+1),y=this.get(s+1,r,n+1),v=this.get(s,r+1,n+1),E=this.get(s+1,r+1,n+1),f=p*(1-i)+u*i,S=d*(1-i)+g*i,C=b*(1-i)+y*i,j=v*(1-i)+E*i,I=f*(1-l)+S*l,R=C*(1-l)+j*l;return I*(1-m)+R*m}gradient(t,o,a){const r=this.lerp(t+.5,o,a)-this.lerp(t-.5,o,a),n=this.lerp(t,o+.5,a)-this.lerp(t,o-.5,a),i=this.lerp(t,o,a+.5)-this.lerp(t,o,a-.5),l=Math.sqrt(r*r+n*n+i*i);if(l<1e-10)return[0,1,0];const m=1/l;return[r*m,n*m,i*m]}memoryMB(){return this.allocatedCount*this.blockCellCount*4/(1024*1024)}}function dn(e,t,o,a=8,s=2){const r=o/t,n=Math.ceil(o/a),i=new Set;for(let p=0;p<t-1;p++)for(let u=0;u<t-1;u++)for(let d=0;d<t-1;d++){const b=e[(p*t+u)*t+d]>=0;let y=!1;for(let v=0;v<=1&&!y;v++)for(let E=0;E<=1&&!y;E++)for(let f=0;f<=1;f++){if(f===0&&E===0&&v===0)continue;if(e[((p+v)*t+(u+E))*t+(d+f)]>=0!==b){y=!0;break}}if(y)for(let v=-s;v<=s;v++)for(let E=-s;E<=s;E++)for(let f=-s;f<=s;f++){const S=d+f,C=u+E,j=p+v;S>=0&&C>=0&&j>=0&&S<t&&C<t&&j<t&&i.add((j*t+C)*t+S)}}const l=new fn(o,a,1);let m=0;return i.forEach(p=>{const u=p%t,d=(p/t|0)%t,g=p/(t*t)|0,b=Math.floor(u*r),y=Math.floor(d*r),v=Math.floor(g*r),E=Math.ceil((u+1)*r),f=Math.ceil((d+1)*r),S=Math.ceil((g+1)*r),C=b/a|0,j=y/a|0,I=v/a|0,R=Math.min(n-1,E/a|0),L=Math.min(n-1,f/a|0),G=Math.min(n-1,S/a|0);for(let h=I;h<=G;h++)for(let c=j;c<=L;c++)for(let _=C;_<=R;_++)l.hasBlock(_,c,h)||(l.allocateBlock(_,c,h),m++)}),console.log("Narrow band: "+i.size+" coarse surface cells -> "+m+" fine blocks ("+l.memoryMB().toFixed(1)+" MB) out of "+n*n*n+" total blocks"),{grid:l,surfaceCells:i,bandBlockCount:m}}function to(e,t){const o=e.blockSize,a=e.blocksPerAxis;e.blocks.forEach((s,r)=>{const n=r%a,i=(r/a|0)%a,l=r/(a*a)|0;t(n,i,l,n*o,i*o,l*o)})}async function hn(e,t,o,a=()=>{}){const s=e.N,r=s-1,n=e.blockSize,i=e.blocksPerAxis;let l=new Map,m=null;function p(T,N,D,M){const z=T/n|0,w=N/n|0,O=D/n|0,A=e.blockKey(z,w,O),P=T-z*n,$=N-w*n,H=((D-O*n)*n+$)*n+P;let V=l.get(A);V||(V={locals:[],globals:[]},l.set(A,V)),V.locals.push(H),V.globals.push(M)}function u(T,N,D){const M=T/n|0,z=N/n|0,w=D/n|0,O=e.blockKey(M,z,w),A=m.get(O);if(!A)return-1;const P=T-M*n,$=N-z*n,H=((D-w*n)*n+$)*n+P,V=A.locals;let U=0,K=V.length-1;for(;U<=K;){const J=U+K>>1;if(V[J]===H)return A.globals[J];V[J]<H?U=J+1:K=J-1}return-1}const d=new Map;function g(T,N,D,M){const z=T/n|0,w=N/n|0,O=D/n|0,A=e.blockKey(z,w,O);let P=d.get(A);P||(P=new Uint8Array(e.blockCellCount),d.set(A,P));const $=T-z*n,X=N-w*n,V=((D-O*n)*n+X)*n+$,U=1<<M;return P[V]&U?!0:(P[V]|=U,!1)}a("contouring",0);const b=new vt(262144),y=new vt(262144);let v=0,E=0;const f=e.allocatedCount,S=[];to(e,(T,N,D,M,z,w)=>{S.push([T,N,D,M,z,w])});for(let T=0;T<S.length;T++){const N=S[T],D=N[3],M=N[4],z=N[5];E++;const w=Math.min(D+n,r),O=Math.min(M+n,r),A=Math.min(z+n,r);for(let P=z;P<A;P++)for(let $=M;$<O;$++)for(let X=D;X<w;X++){const H=e.get(X,$,P),V=H>=0,U=[H,e.get(X+1,$,P),e.get(X,$+1,P),e.get(X+1,$+1,P),e.get(X,$,P+1),e.get(X+1,$,P+1),e.get(X,$+1,P+1),e.get(X+1,$+1,P+1)];let K=!1;for(let ie=1;ie<8;ie++)if(U[ie]>=0!==V){K=!0;break}if(!K)continue;const J=[];for(let ie=0;ie<12;ie++){const le=gt[ie],ve=U[le[0]],W=U[le[1]];if(ve>=0==W>=0)continue;const Y=X+(le[0]&1),oe=$+(le[0]>>1&1),ce=P+(le[0]>>2&1),se=X+(le[1]&1),Z=$+(le[1]>>1&1),ne=P+(le[1]>>2&1);let fe=Y,pe=oe,be=ce,Re=se,Ae=Z,ue=ne,Se=ve;for(let Fe=0;Fe<8;Fe++){const Oe=(fe+Re)*.5,Xe=(pe+Ae)*.5,qe=(be+ue)*.5,ot=e.lerp(Oe,Xe,qe);ot>=0==Se>=0?(fe=Oe,pe=Xe,be=qe,Se=ot):(Re=Oe,Ae=Xe,ue=qe)}const ye=(fe+Re)*.5,ge=(pe+Ae)*.5,me=(be+ue)*.5,Te=e.gradient(ye,ge,me);J.push({point:[we(ye,s,t[0],o[0]),we(ge,s,t[1],o[1]),we(me,s,t[2],o[2])],normal:Te})}if(J.length===0)continue;const ae=[we(X,s,t[0],o[0]),we($,s,t[1],o[1]),we(P,s,t[2],o[2])],ee=[we(X+1,s,t[0],o[0]),we($+1,s,t[1],o[1]),we(P+1,s,t[2],o[2])],te=Wo(J,ae,ee);if(!te)continue;const re=e.gradient(Je(te[0],s,t[0],o[0]),Je(te[1],s,t[1],o[1]),Je(te[2],s,t[2],o[2]));p(X,$,P,v),b.push3(te[0],te[1],te[2]),y.push3(re[0],re[1],re[2]),v++}E&63||(a("contouring",Math.round(40*E/f)),await Ut())}if(a("contouring",50),console.log("DC sparse: "+v+" vertices ("+((b.data.byteLength+y.data.byteLength)/(1024*1024)).toFixed(0)+" MB vertex data)"),v===0)return{positions:new Float32Array(0),normals:new Float32Array(0),indices:new Uint32Array(0),vertexCount:0,faceCount:0};const C=new Map,j=e.blockCellCount+7>>3,I=e.memoryMB();let R=Array.from(e.blocks.keys());for(let T=0;T<R.length;T++){const N=R[T],D=e.blocks.get(N),M=new Uint8Array(j);for(let z=0;z<D.length;z++)D[z]>=0&&(M[z>>3]|=1<<(z&7));C.set(N,M),e.blocks.delete(N),T&255||await Ut()}R=null,e.allocatedCount=0;const L=(C.size*j/(1024*1024)).toFixed(0);console.log("Sign compression: freed "+I.toFixed(0)+" MB float data, using "+L+" MB sign maps"),m=new Map,l.forEach((T,N)=>{const D=T.locals.length,M=new Array(D);for(let P=0;P<D;P++)M[P]=P;const z=T.locals,w=T.globals;M.sort((P,$)=>z[P]-z[$]);const O=new Uint16Array(D),A=new Uint32Array(D);for(let P=0;P<D;P++)O[P]=z[M[P]],A[P]=w[M[P]];m.set(N,{locals:O,globals:A})}),l.clear(),l=null,console.log("Vertex map compaction: "+m.size+" blocks with vertices");function G(T,N,D){if(T<0||N<0||D<0||T>=s||N>=s||D>=s)return!0;const M=T/n|0,z=N/n|0,w=D/n|0,O=e.blockKey(M,z,w),A=C.get(O);if(!A)return!0;const P=T-M*n,$=N-z*n,H=((D-w*n)*n+$)*n+P;return(A[H>>3]&1<<(H&7))!==0}const h=new qo(262144);let c=0,_=0,F=0;const k=m.size;let B=Array.from(m.entries());for(let T=0;T<B.length;T++){const N=B[T],D=N[0],M=N[1];F++;const z=D%i,w=(D/i|0)%i,O=D/(i*i)|0,A=z*n,P=w*n,$=O*n;for(let X=0;X<M.locals.length;X++){const H=M.locals[X],V=H%n,U=(H/n|0)%n,K=H/(n*n)|0,J=A+V,ae=P+U,ee=$+K;if(!(J>=r||ae>=r||ee>=r))for(let te=0;te<12;te++){const re=gt[te],ie=J+(re[0]&1),le=ae+(re[0]>>1&1),ve=ee+(re[0]>>2&1),W=J+(re[1]&1),Y=ae+(re[1]>>1&1),oe=ee+(re[1]>>2&1),ce=G(ie,le,ve),se=G(W,Y,oe);if(ce===se)continue;let Z;const ne=Math.min(ie,W),fe=Math.min(le,Y),pe=Math.min(ve,oe);if(ie!==W?Z=0:le!==Y?Z=1:Z=2,g(ne,fe,pe,Z))continue;c++;const be=(Z+1)%3,Re=(Z+2)%3,Ae=[ne,fe,pe],ue=[-1,-1,-1,-1];let Se=!0;for(let ge=0;ge<4;ge++){const me=[Ae[0],Ae[1],Ae[2]];if(me[be]-=ge&1?0:1,me[Re]-=ge&2?0:1,me[0]<0||me[1]<0||me[2]<0||me[0]>=r||me[1]>=r||me[2]>=r){Se=!1;break}const Te=u(me[0],me[1],me[2]);if(Te<0){Se=!1;break}ue[ge]=Te}if(!Se){_++;continue}const ye=ce;ue[0]!==ue[1]&&ue[0]!==ue[3]&&ue[1]!==ue[3]&&(ye?h.push3(ue[0],ue[3],ue[1]):h.push3(ue[0],ue[1],ue[3])),ue[0]!==ue[2]&&ue[0]!==ue[3]&&ue[2]!==ue[3]&&(ye?h.push3(ue[0],ue[2],ue[3]):h.push3(ue[0],ue[3],ue[2]))}}F&63||(a("contouring",50+Math.round(50*F/k)),await Ut())}return m=null,B=null,a("contouring",100),console.log("DC sparse: "+c+" sign-change edges, "+_+" dropped, "+h.length/3+" faces"),{positions:b.trim(),normals:y.trim(),indices:h.trim(),vertexCount:v,faceCount:Math.floor(h.length/3)}}const Yo=new Float32Array(1),mn=new Uint32Array(Yo.buffer);function pn(e){Yo[0]=e;const t=mn[0],o=t>>16&32768,a=(t>>23&255)-127+15,s=t&8388607;return a<=0?o:a>=31?o|31744:o|a<<10|s>>13}const Ko=new Uint16Array(256);for(let e=0;e<256;e++)Ko[e]=pn(e/255);class Zo{constructor(t){Q(this,"buf");Q(this,"a");Q(this,"v");Q(this,"pos");this.buf=new ArrayBuffer(t||8*1024*1024),this.a=new Uint8Array(this.buf),this.v=new DataView(this.buf),this.pos=0}grow(t){let o=this.pos+t;this.buf.byteLength<256*1024*1024?o=Math.max(this.buf.byteLength*2,o):o=Math.max(Math.round(this.buf.byteLength*1.25),o);const a=new ArrayBuffer(o);new Uint8Array(a).set(this.a),this.buf=a,this.a=new Uint8Array(a),this.v=new DataView(a)}en(t){this.pos+t>this.buf.byteLength&&this.grow(t)}u8(t){this.en(1),this.v.setUint8(this.pos,t),this.pos++}u16(t){this.en(2),this.v.setUint16(this.pos,t,!0),this.pos+=2}u32(t){this.en(4),this.v.setUint32(this.pos,t,!0),this.pos+=4}i32(t){this.en(4),this.v.setInt32(this.pos,t,!0),this.pos+=4}u64(t){this.en(8),this.v.setBigUint64(this.pos,t,!0),this.pos+=8}f64(t){this.en(8),this.v.setFloat64(this.pos,t,!0),this.pos+=8}raw(t){this.en(t.length),this.a.set(t,this.pos),this.pos+=t.length}str(t){this.en(t.length);for(let o=0;o<t.length;o++)this.a[this.pos++]=t.charCodeAt(o)}name(t){this.u32(t.length),this.str(t)}zeros(t){this.en(t),this.pos+=t}bulk64(t){const o=t.length*8;this.en(o),this.a.set(new Uint8Array(t.buffer,t.byteOffset,o),this.pos),this.pos+=o}bulk16(t){const o=t.length*2;this.en(o),this.a.set(new Uint8Array(t.buffer,t.byteOffset,o),this.pos),this.pos+=o}bulkF32(t){const o=t.length*4;this.en(o),this.a.set(new Uint8Array(t.buffer,t.byteOffset,o),this.pos),this.pos+=o}result(){return new Uint8Array(this.buf,0,this.pos)}}const xt=0xFFFFFFFFFFFFFFFFn;function vn(){return{n5childMask:new BigUint64Array(512),n5valueMask:new BigUint64Array(512),n5tileValues:new Uint16Array(32768),n4map:new Map}}function gn(){return{childMask:new BigUint64Array(64),valueMask:new BigUint64Array(64),tileValues:new Uint16Array(4096),leafMap:new Map}}function xn(e,t,o,a,s){const r=new BigUint64Array(8),n=new Uint16Array(512);let i=0;for(let b=0;b<512;b++)s[b]>0&&(r[b>>6]|=1n<<BigInt(b&63),n[b]=Ko[s[b]],i++);if(i===0)return 0;const l=t<<3,m=o<<3,p=a<<3,u=(p&4095)>>7|(m&4095)>>7<<5|(l&4095)>>7<<10;e.n5childMask[u>>6]|=1n<<BigInt(u&63);let d=e.n4map.get(u);d||(d=gn(),e.n4map.set(u,d));const g=(p&127)>>3|(m&127)>>3<<4|(l&127)>>3<<8;return d.childMask[g>>6]|=1n<<BigInt(g&63),d.leafMap.set(g,{mask:r,data:n}),i}function bn(e){let t=0,o=0;return e.n4map.forEach(function(a,s){const r=[];a.leafMap.forEach(function(n,i){let l=!0;for(let u=0;u<8;u++)if(n.mask[u]!==xt){l=!1;break}if(!l)return;const m=n.data[0];let p=!0;for(let u=1;u<512;u++)if(n.data[u]!==m){p=!1;break}p&&r.push([i,m])});for(let n=0;n<r.length;n++){const i=r[n][0],l=r[n][1];a.leafMap.delete(i),a.childMask[i>>6]&=~(1n<<BigInt(i&63)),a.valueMask[i>>6]|=1n<<BigInt(i&63),a.tileValues[i]=l,t++}if(a.leafMap.size===0){let n=!0;for(let i=0;i<64;i++)if(a.valueMask[i]!==xt){n=!1;break}if(n){const i=a.tileValues[0];let l=!0;for(let m=1;m<4096;m++)if(a.tileValues[m]!==i){l=!1;break}l&&(e.n4map.delete(s),e.n5childMask[s>>6]&=~(1n<<BigInt(s&63)),e.n5valueMask[s>>6]|=1n<<BigInt(s&63),e.n5tileValues[s]=i,o++)}}}),{promotedLeaves:t,promotedN4s:o}}function yn(){return{n5childMask:new BigUint64Array(512),n5valueMask:new BigUint64Array(512),n5tileValues:new Float32Array(32768*3),n4map:new Map}}function Sn(){return{childMask:new BigUint64Array(64),valueMask:new BigUint64Array(64),tileValues:new Float32Array(4096*3),leafMap:new Map}}function wn(e,t,o,a,s,r,n){const i=new BigUint64Array(8),l=new Float32Array(512*3);let m=0;for(let v=0;v<512;v++)(s[v]>0||r[v]>0||n[v]>0)&&(i[v>>6]|=1n<<BigInt(v&63),l[v*3]=s[v]/255,l[v*3+1]=r[v]/255,l[v*3+2]=n[v]/255,m++);if(m===0)return 0;const p=t<<3,u=o<<3,d=a<<3,g=(d&4095)>>7|(u&4095)>>7<<5|(p&4095)>>7<<10;e.n5childMask[g>>6]|=1n<<BigInt(g&63);let b=e.n4map.get(g);b||(b=Sn(),e.n4map.set(g,b));const y=(d&127)>>3|(u&127)>>3<<4|(p&127)>>3<<8;return b.childMask[y>>6]|=1n<<BigInt(y&63),b.leafMap.set(y,{mask:i,data:l}),m}function Cn(e){let t=0,o=0;return e.n4map.forEach(function(a,s){const r=[];a.leafMap.forEach(function(n,i){let l=!0;for(let g=0;g<8;g++)if(n.mask[g]!==xt){l=!1;break}if(!l)return;const m=n.data[0],p=n.data[1],u=n.data[2];let d=!0;for(let g=1;g<512;g++)if(n.data[g*3]!==m||n.data[g*3+1]!==p||n.data[g*3+2]!==u){d=!1;break}d&&r.push([i,m,p,u])});for(const[n,i,l,m]of r)a.leafMap.delete(n),a.childMask[n>>6]&=~(1n<<BigInt(n&63)),a.valueMask[n>>6]|=1n<<BigInt(n&63),a.tileValues[n*3]=i,a.tileValues[n*3+1]=l,a.tileValues[n*3+2]=m,t++;if(a.leafMap.size===0){let n=!0;for(let i=0;i<64;i++)if(a.valueMask[i]!==xt){n=!1;break}if(n){const i=a.tileValues[0],l=a.tileValues[1],m=a.tileValues[2];let p=!0;for(let u=1;u<4096;u++)if(a.tileValues[u*3]!==i||a.tileValues[u*3+1]!==l||a.tileValues[u*3+2]!==m){p=!1;break}p&&(e.n4map.delete(s),e.n5childMask[s>>6]&=~(1n<<BigInt(s&63)),e.n5valueMask[s>>6]|=1n<<BigInt(s&63),e.n5tileValues[s*3]=i,e.n5tileValues[s*3+1]=l,e.n5tileValues[s*3+2]=m,o++)}}}),{promotedLeaves:t,promotedN4s:o}}function Qe(e){return Array.from(e.keys()).sort(function(t,o){return t-o})}function je(e,t,o){e.name(t),e.name("string"),e.name(o)}function oo(e,t,o){e.name(t),e.name("bool"),e.u32(1),e.u8(o?1:0)}function Jo(e,t){e.u32(1),e.u32(0),e.u32(0),e.u32(1),e.i32(0),e.i32(0),e.i32(0),e.bulk64(t.n5childMask),e.bulk64(t.n5valueMask),e.u8(6),e.bulk16(t.n5tileValues);const o=Qe(t.n4map);for(let a=0;a<o.length;a++){const s=t.n4map.get(o[a]);e.bulk64(s.childMask),e.bulk64(s.valueMask),e.u8(6),e.bulk16(s.tileValues);const r=Qe(s.leafMap);for(let n=0;n<r.length;n++)e.bulk64(s.leafMap.get(r[n]).mask)}for(let a=0;a<o.length;a++){const s=t.n4map.get(o[a]),r=Qe(s.leafMap);for(let n=0;n<r.length;n++){const i=s.leafMap.get(r[n]);e.bulk64(i.mask),e.u8(6),e.bulk16(i.data),i.data=null}}}function En(e,t){e.u32(1),e.f64(0),e.u32(0),e.u32(0),e.u32(1),e.i32(0),e.i32(0),e.i32(0),e.bulk64(t.n5childMask),e.bulk64(t.n5valueMask),e.u8(6),e.bulkF32(t.n5tileValues);const o=Qe(t.n4map);for(let a=0;a<o.length;a++){const s=t.n4map.get(o[a]);e.bulk64(s.childMask),e.bulk64(s.valueMask),e.u8(6),e.bulkF32(s.tileValues);const r=Qe(s.leafMap);for(let n=0;n<r.length;n++)e.bulk64(s.leafMap.get(r[n]).mask)}for(let a=0;a<o.length;a++){const s=t.n4map.get(o[a]),r=Qe(s.leafMap);for(let n=0;n<r.length;n++){const i=s.leafMap.get(r[n]);e.bulk64(i.mask),e.u8(6),e.bulkF32(i.data),i.data=null}}}function ao(e,t,o,a){const s=a/t;e.name("AffineMap"),e.f64(s),e.f64(0),e.f64(0),e.f64(0),e.f64(0),e.f64(s),e.f64(0),e.f64(0),e.f64(0),e.f64(0),e.f64(s),e.f64(0),e.f64(o[0]+.5*s),e.f64(o[1]+.5*s),e.f64(o[2]+.5*s),e.f64(1)}function Tn(e,t,o,a,s,r){e.u32(0),e.u32(4),je(e,"class","unknown"),je(e,"file_compression","none"),oo(e,"is_saved_as_half_float",!0),je(e,"name",o),ao(e,a,s,r),Jo(e,t)}function Mn(e,t,o,a,s,r){e.u32(0),e.u32(4),je(e,"class","unknown"),je(e,"file_compression","none"),oo(e,"is_saved_as_half_float",!1),je(e,"name",o),ao(e,a,s,r),En(e,t)}function An(e,t,o,a){let s=0;e.n4map.forEach(function(i){s+=i.leafMap.size});const r=2e5+s*1200+e.n4map.size*1e4,n=new Zo(Math.max(r,1024*1024));return n.raw(new Uint8Array([32,66,68,86,0,0,0,0])),n.u32(224),n.u32(8),n.u32(1),n.u8(0),n.str("d2b59639-ac2f-4047-9c50-9648f951180c"),n.u32(0),n.u32(1),n.name("density"),n.name("Tree_float_5_4_3_HalfFloat"),n.u32(0),n.u64(BigInt(n.pos+24)),n.u64(0n),n.u64(0n),n.u32(0),n.u32(4),je(n,"class","unknown"),je(n,"file_compression","none"),oo(n,"is_saved_as_half_float",!0),je(n,"name","density"),ao(n,t,o,a),Jo(n,e),n.result()}function Rn(e,t,o,a,s){let r=0;e.n4map.forEach(function(m){r+=m.leafMap.size});let n=0;t.n4map.forEach(function(m){n+=m.leafMap.size});const i=2e5+r*1200+e.n4map.size*1e4+2e5+n*7200+t.n4map.size*6e4,l=new Zo(Math.max(i,2*1024*1024));return l.raw(new Uint8Array([32,66,68,86,0,0,0,0])),l.u32(224),l.u32(8),l.u32(1),l.u8(0),l.str("d2b59639-ac2f-4047-9c50-9648f951180c"),l.u32(0),l.u32(2),l.name("density"),l.name("Tree_float_5_4_3_HalfFloat"),l.u32(0),l.u64(BigInt(l.pos+24)),l.u64(0n),l.u64(0n),Tn(l,e,"density",o,a,s),l.name("Cd"),l.name("Tree_vec3s_5_4_3"),l.u32(0),l.u64(BigInt(l.pos+24)),l.u64(0n),l.u64(0n),Mn(l,t,"Cd",o,a,s),l.result()}function Fn(e,t){return{formula:e.id,pipelineRevision:0,quality:t?{estimator:t.estimator??0,distanceMetric:t.distanceMetric??0}:void 0}}function lt(e,t,o){const a=o||{};t.uParamA&&e.uniform1f(t.uParamA,a.paramA??8),t.uParamB&&e.uniform1f(t.uParamB,a.paramB??0),t.uParamC&&e.uniform1f(t.uParamC,a.paramC??0),t.uParamD&&e.uniform1f(t.uParamD,a.paramD??0),t.uParamE&&e.uniform1f(t.uParamE,a.paramE??0),t.uParamF&&e.uniform1f(t.uParamF,a.paramF??0);const s=v=>v?[v.x??v[0]??0,v.y??v[1]??0]:[0,0],r=v=>v?[v.x??v[0]??0,v.y??v[1]??0,v.z??v[2]??0]:[0,0,0],n=v=>v?[v.x??v[0]??0,v.y??v[1]??0,v.z??v[2]??0,v.w??v[3]??0]:[0,0,0,0],i=s(a.vec2A);t.uVec2A&&e.uniform2f(t.uVec2A,i[0],i[1]);const l=s(a.vec2B);t.uVec2B&&e.uniform2f(t.uVec2B,l[0],l[1]);const m=s(a.vec2C);t.uVec2C&&e.uniform2f(t.uVec2C,m[0],m[1]);const p=r(a.vec3A);t.uVec3A&&e.uniform3f(t.uVec3A,p[0],p[1],p[2]);const u=r(a.vec3B);t.uVec3B&&e.uniform3f(t.uVec3B,u[0],u[1],u[2]);const d=r(a.vec3C);t.uVec3C&&e.uniform3f(t.uVec3C,d[0],d[1],d[2]);const g=n(a.vec4A);t.uVec4A&&e.uniform4f(t.uVec4A,g[0],g[1],g[2],g[3]);const b=n(a.vec4B);t.uVec4B&&e.uniform4f(t.uVec4B,b[0],b[1],b[2],b[3]);const y=n(a.vec4C);if(t.uVec4C&&e.uniform4f(t.uVec4C,y[0],y[1],y[2],y[3]),t.uJulia){const v=a.julia;Array.isArray(v)?e.uniform3f(t.uJulia,v[0]??0,v[1]??0,v[2]??0):v&&typeof v=="object"?e.uniform3f(t.uJulia,v.x??0,v.y??0,v.z??0):e.uniform3f(t.uJulia,0,0,0)}t.uJuliaMode&&e.uniform1f(t.uJuliaMode,a.juliaMode?1:0),t.uEscapeThresh&&e.uniform1f(t.uEscapeThresh,a.escapeThresh??10),t.uDeBailout&&e.uniform1f(t.uDeBailout,a.deBailout??100),t.uDistanceMetric&&e.uniform1f(t.uDistanceMetric,a.distanceMetric??0)}function ct(e,t,o){if(t.uWeaveEnabled&&e.uniform1f(t.uWeaveEnabled,(o==null?void 0:o.weaveEnabled)===!1?0:1),!o)return;const a=s=>s.charAt(0).toUpperCase()+s.slice(1);for(const[s,r]of Object.entries(o)){if(s==="weaveEnabled")continue;const n=t["u"+a(s)];n&&(/^ws\d+Vec2/.test(s)?e.uniform2f(n,(r==null?void 0:r.x)??0,(r==null?void 0:r.y)??0):/^ws\d+Vec3/.test(s)?e.uniform3f(n,(r==null?void 0:r.x)??0,(r==null?void 0:r.y)??0,(r==null?void 0:r.z)??0):/^ws\d+Vec4/.test(s)?e.uniform4f(n,(r==null?void 0:r.x)??0,(r==null?void 0:r.y)??0,(r==null?void 0:r.z)??0,(r==null?void 0:r.w)??0):e.uniform1f(n,typeof r=="number"?r:r?1:0))}}function wo(e,t,o,a){const s=e.createShader(t);if(!s)throw new Error("Failed to create shader");if(e.shaderSource(s,o),e.compileShader(s),!e.getShaderParameter(s,e.COMPILE_STATUS)){const r=e.getShaderInfoLog(s)||"",n=t===e.VERTEX_SHADER?"vertex":"fragment";a("Shader compile error ("+n+"): "+r,"error");const i=o.split(`
`),l=r.match(/\d+:\d+/g)||[];for(let m=0;m<Math.min(l.length,5);m++){const p=parseInt(l[m].split(":")[1])-1;p>=0&&p<i.length&&a("  Line "+(p+1)+": "+i[p].trim(),"error")}throw new Error("Shader compile: "+r.split(`
`)[0])}return s}function ut(e,t,o,a){const s=e.createProgram();if(!s)throw new Error("Failed to create program");if(e.attachShader(s,wo(e,e.VERTEX_SHADER,t,a)),e.attachShader(s,wo(e,e.FRAGMENT_SHADER,o,a)),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS)){const r=e.getProgramInfoLog(s)||"";throw a("Program link error: "+r,"error"),new Error("Program link: "+r)}return s}function bt(){const e=document.createElement("canvas");e.width=2048,e.height=2048;const t=e.getContext("webgl2",{antialias:!1});if(!t)throw new Error("WebGL2 not supported");return t.getExtension("EXT_color_buffer_float"),t.getExtension("OES_texture_float_linear"),t}function no(e,t){const o={};for(let a=0;a<Ze.length;a++)o[Ze[a]]=e.getUniformLocation(t,Ze[a]);return o}function et(e,t,o,a,s,r,n){Be.register(o);const i=rn.generateMeshSDFLibrary(Fn(o,n)),l=a,m=`#version 300 es
precision highp float;
uniform float uZ;
uniform float uPower;
uniform int   uIters;
uniform float uInvRes;
uniform vec2  uTileOffset;
uniform vec3  uBoundsMin;
// @bug PRODUCTION: scalar range applied to all three axes, so a NON-CUBIC export
//   box silently produces anisotropic (stretched) geometry. Callers compute it as
//   'gridMax[0] - gridMin[0]' — the X extent only — and the shader reuses it for
//   Y and Z below. Correct output requires a vec3.
//
//   NOT a one-line type change, which is why it is still here: 'voxelSize' is
//   derived from this uniform and then used as a SCALAR in a dozen places —
//   SDF magnitude ('sdf = -voxelSize * …'), contour thresholds
//   ('absDist < voxelSize * 2'), the Newton solve's 'uVoxelSize'. Making the
//   uniform a vec3 makes voxelSize a vec3 and breaks all of them. There is also
//   a real question underneath: with non-cubic voxels an SDF distance is still
//   isotropic in world space, so the threshold needs a defensible scalar (min?
//   mean?) rather than a per-axis one.
//
//   DEFERRED 2026-07-28 by owner decision: mesh-export is still a v2 prototype,
//   so this is to be tackled when the exporter is integrated properly rather
//   than patched now. Note this tree has NO runtime guard of any kind
//   (.claude/rules/sibling-apps.md), so there is nothing that would catch a
//   wrong fix — verify by exporting a deliberately non-cubic box and measuring
//   it in a DCC tool.
uniform float uBoundsRange;
uniform float uSurfaceThreshold;
out vec4 fragColor;

${i}

void main() {
  float voxelSize = uBoundsRange * uInvRes;
  vec3 center = vec3(
    (gl_FragCoord.x + uTileOffset.x) * uInvRes * uBoundsRange + uBoundsMin.x,
    (gl_FragCoord.y + uTileOffset.y) * uInvRes * uBoundsRange + uBoundsMin.y,
    uZ * uBoundsRange + uBoundsMin.z
  );

  const int SS = ${l};
  const int TOTAL = SS * SS * SS;
  float step = 1.0 / float(SS);
  float halfStep = step * 0.5;
  float h = voxelSize * 0.5;

  float sumDist = 0.0;
  int insideCount = 0;
  int outsideCount = 0;
  float minOutsideDist = 1e10;
  float thresh = uSurfaceThreshold;

  float jx = fract(sin(dot(center.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float jy = fract(sin(dot(center.yz, vec2(93.989, 67.345))) * 23421.6312);
  float jz = fract(sin(dot(center.xz, vec2(45.164, 38.927))) * 61532.2847);
  float jitter = h * step * 0.3;

  for (int sz = 0; sz < ${l}; sz++) {
    for (int sy = 0; sy < ${l}; sy++) {
      for (int sx = 0; sx < ${l}; sx++) {
        vec3 p = center + h * vec3(
          (float(sx) * step + halfStep) * 2.0 - 1.0,
          (float(sy) * step + halfStep) * 2.0 - 1.0,
          (float(sz) * step + halfStep) * 2.0 - 1.0
        );
        p += vec3(jx - 0.5, jy - 0.5, jz - 0.5) * jitter;

        float d = formulaDE(p);
        if (d < thresh) {
          insideCount++;
        } else {
          outsideCount++;
          minOutsideDist = min(minOutsideDist, d - thresh);
          sumDist += d - thresh;
        }
      }
    }
  }

  float sdf;
  if (insideCount == 0) {
    sdf = sumDist / float(TOTAL);
  } else if (outsideCount == 0) {
    sdf = -voxelSize * (1.0 + float(insideCount) / float(TOTAL) * 0.25);
  } else {
    float ratio = float(outsideCount) / float(TOTAL);
    sdf = mix(-minOutsideDist, minOutsideDist, ratio);
  }

  fragColor = vec4(sdf, 0.0, 0.0, 1.0);
}`,p=ut(e,tt,m,s);e.useProgram(p);const u=e.createTexture();e.bindTexture(e.TEXTURE_2D,u),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA32F,t,t);const d=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,d),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,u,0),e.viewport(0,0,t,t),e.bindVertexArray(e.createVertexArray());const g=["uZ","uPower","uIters","uInvRes","uTileOffset","uBoundsMin","uBoundsRange",...Ze],b={};for(let y=0;y<g.length;y++)b[g[y]]=e.getUniformLocation(p,g[y]);return{prog:p,loc:b,fbo:d,tex:u}}function ft(e,t,o,a,s,r,n,i,l,m){e.useProgram(t.prog),e.uniform1f(t.loc.uPower,a),e.uniform1i(t.loc.uIters,s),e.uniform1f(t.loc.uInvRes,1/o),e.uniform3f(t.loc.uBoundsMin,r[0],r[1],r[2]),e.uniform1f(t.loc.uBoundsRange,n),t.loc.uSurfaceThreshold&&e.uniform1f(t.loc.uSurfaceThreshold,m??0),lt(e,t.loc,i),ct(e,t.loc,l),e.bindFramebuffer(e.FRAMEBUFFER,t.fbo)}async function Qo(e,t,o,a,s,r,n,i,l,m,p,u,d){const{log:g,setPhase:b,setStatus:y,tick:v}=m,E=128,f=i[0]-n[0];let S=0,C=a-1;if(a>E){g("Coarse pre-pass: sampling "+E+"³ to detect Z range...","info"),b("Coarse Pre-pass",0),y("Coarse pre-pass ("+E+"³)..."),await v();const j=et(e,E,t,1,g,p,u);ft(e,j,E,s,r,n,f,o,p,d),e.viewport(0,0,E,E);const I=new Float32Array(E*E*4);let R=E,L=-1;for(let G=0;G<E;G++){e.uniform1f(j.loc.uZ,(G+.5)/E),e.uniform2f(j.loc.uTileOffset,0,0),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,E,E,e.RGBA,e.FLOAT,I);let h=!1;for(let c=0;c<E*E;c++)if(I[c*4]<l*3){h=!0;break}h&&(G<R&&(R=G),L=G)}if(e.deleteTexture(j.tex),e.deleteFramebuffer(j.fbo),e.deleteProgram(j.prog),L>=R){const h=a/E;S=Math.max(0,Math.floor((R-2)*h)),C=Math.min(a-1,Math.ceil((L+2+1)*h)),S=S&-8,C=Math.min(a-1,C|7);const c=(100*(1-(C-S+1)/a)).toFixed(0);g("Coarse pre-pass: data in Z ["+R+","+L+"] of "+E+" → fine Z ["+S+","+C+"] of "+a+" (skipping "+c+"% of slices)","data")}else g("Coarse pre-pass: no data found — sampling all slices","warn");b("Coarse Pre-pass",100)}return{zSliceMin:S,zSliceMax:C}}function ea(e,t,o,a,s,r,n,i,l){function m(p,u){if(e.useProgram(t.prog),e.bindFramebuffer(e.FRAMEBUFFER,t.fbo),e.uniform1f(t.loc.uZ,p),o<=a){e.uniform2f(t.loc.uTileOffset,0,0),e.viewport(0,0,o,o),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,o,o,e.RGBA,e.FLOAT,s);for(let d=0;d<o*o;d++)u[d]=s[d*4]}else for(let d=0;d<o;d+=a)for(let g=0;g<o;g+=a){const b=Math.min(a,o-g),y=Math.min(a,o-d);e.uniform2f(t.loc.uTileOffset,g,d),e.viewport(0,0,b,y),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,b,y,e.RGBA,e.FLOAT,s);for(let v=0;v<y;v++)for(let E=0;E<b;E++)u[(d+v)*o+(g+E)]=s[(v*b+E)*4]}}if(!i||i<=1)m((n+.5)/o,r);else{r.fill(0);const p=1/i;for(let u=0;u<i;u++){const d=(n+(u+.5)*p)/o;m(d,l);for(let g=0;g<o*o;g++)r[g]+=l[g]}for(let u=0;u<o*o;u++)r[u]*=p}}function ta(e,t,o,a){const s=t/a,r=new ImageData(a,a);for(let n=0;n<a;n++){const i=Math.min(Math.round(n*s),t-1);for(let l=0;l<a;l++){const m=Math.min(Math.round(l*s),t-1),p=e[i*t+m],u=Math.abs(p),d=u<o*2?Math.round(255*(1-u/(o*2))):0,g=p<0?50:0,b=(n*a+l)*4;r.data[b]=d+g,r.data[b+1]=p<0?30:d,r.data[b+2]=d,r.data[b+3]=255}}return r}async function Co(e,t,o,a,s,r,n,i,l,m,p,u,d,g,b,y){const{setProgress:v,setPhase:E,setStatus:f,tick:S,log:C,onSlicePreview:j}=g,I=Math.min(o,2048),R=i[0]-n[0];(!p||p<1)&&(p=1),u==null&&(u=0),d==null&&(d=o-1),ft(e,t,o,a,s,n,R,r,b,y),e.viewport(0,0,I,I);const L=new Float32Array(I*I*4),G=new Float32Array(o*o*o),h=R/o,c=new Float32Array(o*o),_=p>1?new Float32Array(o*o):null,F=Math.min(o,512);(u>0||d<o-1)&&G.fill(1),p>1&&C("Z sub-slicing: "+p+" sub-samples per voxel layer (smooths Z-axis banding)","info");const k=d-u+1;let B=0;for(let T=u;T<=d;T++){if(ea(e,t,o,I,L,c,T,p,_),G.set(c,T*o*o),j){const N=ta(c,o,h,F);j(N,F,F)}B++,v(l+Math.round(B/k*m)),E("SDF Sampling",Math.round(B/k*100)),B&3||(f("Sampling SDF... slice "+B+"/"+k),await S())}return G}function Pn(e,t,o,a,s,r,n,i,l){const m=n/l,p=new ImageData(l,l);for(let u=0;u<l;u++){const d=Math.round(u*m);for(let g=0;g<l;g++){const b=Math.round(g*m),y=(u*l+g)*4;if(b>=t&&b<a&&d>=o&&d<s){const v=((d-o)*r+(b-t))*4,E=e[v],f=Math.abs(E),S=f<i*2?Math.round(255*(1-f/(i*2))):0,C=E<0?50:0;p.data[y]=S+C,p.data[y+1]=E<0?30:S,p.data[y+2]=S}else p.data[y]=15,p.data[y+1]=15,p.data[y+2]=20;p.data[y+3]=255}}return p}async function Ln(e,t,o,a,s,r,n,i,l,m,p,u,d){const{setProgress:g,setPhase:b,setStatus:y,tick:v,onSlicePreview:E}=p,f=o.N,S=o.blockSize,C=Math.min(f,2048),j=i[0]-n[0];ft(e,t,f,a,s,n,j,r,u,d),e.viewport(0,0,C,C);const I=new Map;to(o,(F,k,B,T,N,D)=>{for(let M=0;M<S;M++){const z=D+M;if(z>=f)continue;let w=I.get(z);w||(w={entries:[],minX:T,minY:N,maxX:T+S,maxY:N+S},I.set(z,w)),w.entries.push({startX:T,startY:N}),T<w.minX&&(w.minX=T),N<w.minY&&(w.minY=N),T+S>w.maxX&&(w.maxX=T+S),N+S>w.maxY&&(w.maxY=N+S)}});const R=Array.from(I.keys()).sort((F,k)=>F-k);let L=0;for(let F=0;F<R.length;F++){const k=I.get(R[F]),B=Math.min(f,k.maxX)-Math.max(0,k.minX),T=Math.min(f,k.maxY)-Math.max(0,k.minY),N=B*T*4;N>L&&(L=N)}const G=new Float32Array(L),h=Math.min(f,512),c=j/f;let _=0;for(let F=0;F<R.length;F++){const k=R[F],B=I.get(k);e.uniform1f(t.loc.uZ,(k+.5)/f);const T=Math.max(0,B.minX),N=Math.max(0,B.minY),D=Math.min(f,B.maxX),M=Math.min(f,B.maxY),z=D-T,w=M-N;e.uniform2f(t.loc.uTileOffset,T,N),e.viewport(0,0,z,w),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,z,w,e.RGBA,e.FLOAT,G);const O=B.entries;for(let A=0;A<O.length;A++){const P=O[A];for(let $=0;$<S;$++){const X=P.startX+$;if(!(X<T||X>=D))for(let H=0;H<S;H++){const V=P.startY+H;if(V<N||V>=M)continue;const U=((V-N)*z+(X-T))*4;o.set(X,V,k,G[U])}}}if(_++,!(_&7)){if(E){const A=Pn(G,T,N,D,M,z,f,c,h);E(A,h,h)}g(l+Math.round(_/R.length*m)),b("Fine SDF Sampling",Math.round(_/R.length*100)),y("Sampling fine SDF... slice "+_+"/"+R.length+" (narrow-band)"),await v()}}return o}async function Dn(e,t,o,a,s,r,n,i,l,m,p,u,d,g,b,y){const{log:v,setProgress:E,setPhase:f,setStatus:S,tick:C,onSlicePreview:j}=u,I=i[0]-n[0],R=I/a,L=8,G=a/L|0,h=Math.min(a,2048);(!p||p<1)&&(p=1);const c=await Qo(e,t,o,a,s,r,n,i,R,u,d,g,b),{zSliceMin:_,zSliceMax:F}=c,k=et(e,h,t,m||1,v,d,g);ft(e,k,a,s,r,n,I,o,d,b);const B=new Float32Array(h*h*4),T=vn();let N=0;const D=new Array(L);for(let H=0;H<L;H++)D[H]=new Float32Array(a*a);const M=p>1?new Float32Array(a*a):null,z=Math.min(a,512),w=F-_+1;let O=0;p>1&&v("Z sub-slicing: "+p+" sub-samples per voxel layer (smooths Z-axis banding)","info");for(let H=_;H<=F;H++){const V=D[H%L];if(ea(e,k,a,h,B,V,H,p,M),H%L===L-1){const U=H/L|0;for(let K=0;K<G;K++)for(let J=0;J<G;J++){const ae=new Uint8Array(512);let ee=!1;for(let te=0;te<L;te++){const re=D[te];for(let ie=0;ie<L;ie++)for(let le=0;le<L;le++){const ve=J*L+le,W=K*L+ie,Y=re[W*a+ve],oe=te|ie<<3|le<<6;let ce;Y<0?ce=255:ce=Math.round(Math.max(0,Math.min(255,255*(1-Y/(R*2.5))))),ae[oe]=ce,ce>0&&(ee=!0)}}ee&&(N+=xn(T,J,K,U,ae))}}if(O++,!(O&7)){const U=Math.round(O/w*80);if(E(U),f("VDB Sampling",Math.round(O/w*100)),S("VDB sampling slice "+O+"/"+w+(_>0||F<a-1?" (Z "+_+"–"+F+")":"")),j){const K=ta(D[H%L],a,R,z);j(K,z,z)}await C()}}if(e.deleteTexture(k.tex),e.deleteFramebuffer(k.fbo),e.deleteProgram(k.prog),u.memAlloc){let H=0;T.n4map.forEach(U=>{H+=U.leafMap.size});const V=Math.round((H*1.1+T.n4map.size*10)/1024);u.memAlloc("vdbDensity","VDB Density",V,"#8c6")}let A=null;if(y){f("VDB Color",0),S("Sampling voxel colors..."),v("Color pass: sampling orbit-trap colors for active voxels","phase");let H=0;if(T.n4map.forEach(V=>{V.leafMap.forEach(U=>{for(let K=0;K<8;K++){let J=U.mask[K];for(;J!==0n;)J&=J-1n,H++}})}),v("Color pass: "+H.toLocaleString()+" active voxels to colorize","data"),H>0){const V=yn(),U=Math.min(e.getParameter(e.MAX_TEXTURE_SIZE),2048),K=U*U,J=jo({definition:t}),ae=ut(e,tt,J,v),ee=no(e,ae),te=e.createVertexArray(),re=e.getUniformLocation(ae,"uPositions"),ie=e.getUniformLocation(ae,"uPower"),le=e.getUniformLocation(ae,"uIters"),ve=e.getUniformLocation(ae,"uWidth"),W=e.getUniformLocation(ae,"uJitterOffset"),Y=[];T.n4map.forEach((ge,me)=>{ge.leafMap.forEach((Te,Fe)=>{Y.push(me,Fe)})});const oe=Y.length>>1,ce=Math.ceil(Math.sqrt(K)),se=Math.ceil(K/ce),Z=ce*se,ne=new Float32Array(Z*4),fe=new Uint8Array(Z*4),pe=new Uint16Array(K),be=new Uint32Array(K),Re=new Uint8Array(512),Ae=new Uint8Array(512),ue=new Uint8Array(512);let Se=0,ye=0;for(;ye<oe;){let ge=0,me=ye;for(;me<oe&&ge+512<=K;){const _e=Y[me*2],Ge=Y[me*2+1],at=T.n4map.get(_e).leafMap.get(Ge),Mt=(_e>>10&31)<<7,At=(_e>>5&31)<<7,Rt=(_e&31)<<7,Ft=(Ge>>8&15)<<3,Pt=(Ge>>4&15)<<3,Lt=(Ge&15)<<3,Dt=Mt+Ft,_t=At+Pt,kt=Rt+Lt;for(let Pe=0;Pe<512;Pe++){if((at.mask[Pe>>6]&1n<<BigInt(Pe&63))===0n)continue;const na=Pe&7,sa=Pe>>3&7,ra=Pe>>6&7;ne[ge*4]=n[0]+(Dt+ra+.5)*R,ne[ge*4+1]=n[1]+(_t+sa+.5)*R,ne[ge*4+2]=n[2]+(kt+na+.5)*R,ne[ge*4+3]=1,pe[ge]=Pe,be[ge]=me,ge++}me++}const Te=ge;if(Te===0){ye=me;continue}const Fe=Math.ceil(Math.sqrt(Te)),Oe=Math.ceil(Te/Fe);e.useProgram(ae);const Xe=e.createTexture();e.bindTexture(e.TEXTURE_2D,Xe),e.texImage2D(e.TEXTURE_2D,0,e.RGBA32F,Fe,Oe,0,e.RGBA,e.FLOAT,ne.subarray(0,Fe*Oe*4)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);const qe=e.createTexture();e.bindTexture(e.TEXTURE_2D,qe),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,Fe,Oe);const ot=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,ot),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,qe,0),e.viewport(0,0,Fe,Oe),e.bindVertexArray(te),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,Xe),e.uniform1i(re,0),e.uniform1f(ie,s),e.uniform1i(le,r),e.uniform1i(ve,Fe),e.uniform3f(W,0,0,0),lt(e,ee,o),ct(e,ee,d),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,Fe,Oe,e.RGBA,e.UNSIGNED_BYTE,fe),e.deleteTexture(Xe),e.deleteTexture(qe),e.deleteFramebuffer(ot);let Ne=0;for(let _e=ye;_e<me;_e++){if(Ne>=Te||be[Ne]!==_e)continue;const Ge=Y[_e*2],at=Y[_e*2+1],Mt=(Ge>>10&31)<<7,At=(Ge>>5&31)<<7,Rt=(Ge&31)<<7,Ft=(at>>8&15)<<3,Pt=(at>>4&15)<<3,Lt=(at&15)<<3,Dt=Mt+Ft>>3,_t=At+Pt>>3,kt=Rt+Lt>>3;for(Re.fill(0),Ae.fill(0),ue.fill(0);Ne<Te&&be[Ne]===_e;){const Pe=pe[Ne];Re[Pe]=fe[Ne*4],Ae[Pe]=fe[Ne*4+1],ue[Pe]=fe[Ne*4+2],Ne++}wn(V,Dt,_t,kt,Re,Ae,ue)}Se+=Te,ye=me;const ro=Math.round(Se/H*100);E(80+Math.round(ro*.12)),f("VDB Color",ro),S("Color pass: "+Se.toLocaleString()+"/"+H.toLocaleString()+" voxels"),await C()}if(e.deleteProgram(ae),e.deleteVertexArray(te),Cn(V),A=V,u.memAlloc){let ge=0;V.n4map.forEach(Te=>{ge+=Te.leafMap.size});const me=Math.round((ge*6.2+V.n4map.size*60)/1024);u.memAlloc("vdbColor","VDB Color",me,"#e6a")}v("Color pass complete: Cd vec3s grid built","success")}f("VDB Color",100),await C()}E(92),f("VDB Optimize",0),S("Optimizing VDB tree...");const P=bn(T);E(95),f("VDB Serialize",50),S("Serializing VDB..."),await C();let $=0;T.n4map.forEach(H=>{$+=H.leafMap.size});let X;if(A?X=Rn(T,A,a,n,I):X=An(T,a,n,I),u.memFree&&(u.memFree("vdbDensity"),A&&u.memFree("vdbColor")),u.memAlloc){const H=Math.round(X.byteLength/1048576);u.memAlloc("vdbBlob","VDB File",H,"#5af")}return E(100),f("VDB Complete",100),{blob:new Blob([X.buffer.slice(X.byteOffset,X.byteOffset+X.byteLength)],{type:"application/octet-stream"}),voxelCount:N,leafCount:$,promoted:P,zRange:[_,F],skippedSlices:a-w}}async function _n(e,t,o,a,s,r,n,i,l,m,p){const{log:u,tick:d}=l,g=t.N,b=t.blockSize,y=t.blocksPerAxis,v=Math.min(g,2048),E=i[0]-n[0],f=t.blockCellCount+7>>3,S=ka({definition:o}),C=ut(e,tt,S,u);e.useProgram(C);const j=["uZ","uPower","uIters","uInvRes","uTileOffset","uBoundsMin","uBoundsRange",...Ze],I={};for(let B=0;B<j.length;B++)I[j[B]]=e.getUniformLocation(C,j[B]);const R=e.createTexture();e.bindTexture(e.TEXTURE_2D,R),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA32F,v,v);const L=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,L),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,R,0),e.uniform1f(I.uPower,a),e.uniform1i(I.uIters,s),e.uniform1f(I.uInvRes,1/g),e.uniform3f(I.uBoundsMin,n[0],n[1],n[2]),e.uniform1f(I.uBoundsRange,E),lt(e,I,r),ct(e,I,p),e.bindVertexArray(e.createVertexArray());const G=new Map;to(t,(B,T,N,D,M,z)=>{for(let w=0;w<b;w++){const O=z+w;if(O>=g)continue;let A=G.get(O);A||(A={entries:[],minX:D,minY:M,maxX:D+b,maxY:M+b},G.set(O,A)),A.entries.push({startX:D,startY:M}),D<A.minX&&(A.minX=D),M<A.minY&&(A.minY=M),D+b>A.maxX&&(A.maxX=D+b),M+b>A.maxY&&(A.maxY=M+b)}});const h=Array.from(G.keys()).sort((B,T)=>B-T);let c=0;for(let B=0;B<h.length;B++){const T=G.get(h[B]),N=Math.min(g,T.maxX)-Math.max(0,T.minX),D=Math.min(g,T.maxY)-Math.max(0,T.minY);N*D*4>c&&(c=N*D*4)}const _=new Float32Array(c),F=new Map;t.blocks.forEach((B,T)=>{F.set(T,new Uint8Array(f))});let k=0;for(let B=0;B<h.length;B++){const T=h[B],N=G.get(T);e.uniform1f(I.uZ,(T+.5)/g);const D=Math.max(0,N.minX),M=Math.max(0,N.minY),z=Math.min(g,N.maxX),w=Math.min(g,N.maxY),O=z-D,A=w-M;e.uniform2f(I.uTileOffset,D,M),e.viewport(0,0,O,A),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readPixels(0,0,O,A,e.RGBA,e.FLOAT,_);const P=N.entries;for(let $=0;$<P.length;$++){const X=P[$],H=X.startX/b|0,V=X.startY/b|0,U=T/b|0,K=(U*y+V)*y+H,J=F.get(K);if(!J)continue;const ae=T-U*b;for(let ee=0;ee<b;ee++){const te=X.startX+ee;if(!(te<D||te>=z))for(let re=0;re<b;re++){const ie=X.startY+re;if(ie<M||ie>=w)continue;const le=((ie-M)*O+(te-D))*4;if(_[le]>.5){const ve=(ae*b+re)*b+ee;J[ve>>3]|=1<<(ve&7),k++}}}}!(B&7)&&m&&(m(Math.round(B/h.length*100)),await d())}return e.deleteTexture(R),e.deleteFramebuffer(L),e.deleteProgram(C),{escapeMap:F,solidCount:k}}function kn(e,t,o,a,s,r,n,i,l,m){i||(i=6);const p=t.vertexCount,u=Math.ceil(Math.sqrt(p)),d=Math.ceil(p/u),g=new Float32Array(u*d*4);for(let R=0;R<p;R++)g[R*4]=t.positions[R*3],g[R*4+1]=t.positions[R*3+1],g[R*4+2]=t.positions[R*3+2],g[R*4+3]=1;const b=e.createTexture();e.bindTexture(e.TEXTURE_2D,b),e.texImage2D(e.TEXTURE_2D,0,e.RGBA32F,u,d,0,e.RGBA,e.FLOAT,g),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);const y=e.createTexture();e.bindTexture(e.TEXTURE_2D,y),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA32F,u,d);const v=e.createTexture();e.bindTexture(e.TEXTURE_2D,v),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA32F,u,d);const E=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,E),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,y,0),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT1,e.TEXTURE_2D,v,0),e.drawBuffers([e.COLOR_ATTACHMENT0,e.COLOR_ATTACHMENT1]);const f=Ia({definition:o,deType:"auto"}),S=ut(e,tt,f,l);e.useProgram(S),e.viewport(0,0,u,d),e.bindVertexArray(e.createVertexArray()),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,b),e.uniform1i(e.getUniformLocation(S,"uPositions"),0),e.uniform1f(e.getUniformLocation(S,"uPower"),s),e.uniform1i(e.getUniformLocation(S,"uIters"),r),e.uniform1f(e.getUniformLocation(S,"uVoxelSize"),n),e.uniform1i(e.getUniformLocation(S,"uNewtonSteps"),i);const C=no(e,S);lt(e,C,a),ct(e,C,m),e.drawArrays(e.TRIANGLE_STRIP,0,4),e.readBuffer(e.COLOR_ATTACHMENT0);const j=new Float32Array(u*d*4);e.readPixels(0,0,u,d,e.RGBA,e.FLOAT,j),e.readBuffer(e.COLOR_ATTACHMENT1);const I=new Float32Array(u*d*4);e.readPixels(0,0,u,d,e.RGBA,e.FLOAT,I);for(let R=0;R<p;R++)t.positions[R*3]=j[R*4],t.positions[R*3+1]=j[R*4+1],t.positions[R*3+2]=j[R*4+2],t.normals[R*3]=I[R*4],t.normals[R*3+1]=I[R*4+1],t.normals[R*3+2]=I[R*4+2];return e.deleteTexture(b),e.deleteTexture(y),e.deleteTexture(v),e.deleteFramebuffer(E),e.deleteProgram(S),t}async function In(e,t,o,a,s,r,n,i,l,m){const{log:p,setProgress:u,setPhase:d,setStatus:g,tick:b}=l;(!n||n<1)&&(n=1),i||(i=0);const y=t.vertexCount,v=Math.ceil(Math.sqrt(y)),E=Math.ceil(y/v);p("Color texture: "+v+"x"+E+" ("+(v*E*16/(1024*1024)).toFixed(0)+" MB position data)"+(n>1?" | "+n+" samples, radius="+i.toFixed(5):""),"mem");let f=new Float32Array(v*E*4);for(let _=0;_<y;_++)f[_*4]=t.positions[_*3],f[_*4+1]=t.positions[_*3+1],f[_*4+2]=t.positions[_*3+2],f[_*4+3]=1;const S=jo({definition:o}),C=ut(e,tt,S,p);e.useProgram(C);const j=e.createTexture();e.bindTexture(e.TEXTURE_2D,j),e.texImage2D(e.TEXTURE_2D,0,e.RGBA32F,v,E,0,e.RGBA,e.FLOAT,f),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),f=null;const I=n>1,R=e.createTexture();e.bindTexture(e.TEXTURE_2D,R),e.texStorage2D(e.TEXTURE_2D,1,I?e.RGBA32F:e.RGBA8,v,E);const L=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,L),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,R,0),e.viewport(0,0,v,E),e.bindVertexArray(e.createVertexArray());const G=no(e,C),h=e.getUniformLocation(C,"uJitterOffset");if(e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,j),e.uniform1i(e.getUniformLocation(C,"uPositions"),0),e.uniform1f(e.getUniformLocation(C,"uPower"),s),e.uniform1i(e.getUniformLocation(C,"uIters"),r),e.uniform1i(e.getUniformLocation(C,"uWidth"),v),lt(e,G,a),ct(e,G,m),n<=1)e.uniform3f(h,0,0,0),e.drawArrays(e.TRIANGLE_STRIP,0,4);else{e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE);const _=Math.PI*(3-Math.sqrt(5));for(let F=0;F<n;F++){const k=Math.acos(1-2*(F+.5)/n),B=_*F,T=i*Math.cbrt((F+.5)/n),N=T*Math.sin(k)*Math.cos(B),D=T*Math.sin(k)*Math.sin(B),M=T*Math.cos(k);if(e.uniform3f(h,N,D,M),e.drawArrays(e.TRIANGLE_STRIP,0,4),!(F&3)||F===n-1){const z=Math.round((F+1)/n*100);u(80+Math.round((F+1)/n*10)),d("Phase 5: Vertex Coloring",z),g("Color sample "+(F+1)+"/"+n),await b()}}e.disable(e.BLEND)}const c=new Uint8Array(y*4);if(I){const _=new Float32Array(v*E*4);e.readPixels(0,0,v,E,e.RGBA,e.FLOAT,_);const F=1/n;for(let k=0;k<y;k++)c[k*4]=Math.min(255,Math.round(_[k*4]*F*255)),c[k*4+1]=Math.min(255,Math.round(_[k*4+1]*F*255)),c[k*4+2]=Math.min(255,Math.round(_[k*4+2]*F*255)),c[k*4+3]=255}else{const _=new Uint8Array(v*E*4);e.readPixels(0,0,v,E,e.RGBA,e.UNSIGNED_BYTE,_);for(let F=0;F<y;F++)c[F*4]=_[F*4],c[F*4+1]=_[F*4+1],c[F*4+2]=_[F*4+2],c[F*4+3]=255}return e.deleteTexture(j),e.deleteTexture(R),e.deleteFramebuffer(L),e.deleteProgram(C),c}async function zn(e,t,o,a,s,r,n){var b;const i=bt(),l=64,m=6,p=[-m/2,-m/2,-m/2],u=m,d=u/l,g=n??0;try{const y=et(i,l,e,1,()=>{},s,r);ft(i,y,l,a,o,p,u,t,s,g),i.viewport(0,0,l,l);const v=new Float32Array(l*l*4);let E=1/0,f=1/0,S=1/0,C=-1/0,j=-1/0,I=-1/0,R=!1;for(let F=0;F<l;F++){i.uniform1f(y.loc.uZ,(F+.5)/l),i.uniform2f(y.loc.uTileOffset,0,0),i.drawArrays(i.TRIANGLE_STRIP,0,4),i.readPixels(0,0,l,l,i.RGBA,i.FLOAT,v);const k=p[2]+(F+.5)*d;for(let B=0;B<l;B++)for(let T=0;T<l;T++)if(v[(B*l+T)*4]<d*2){const D=p[0]+(T+.5)*d,M=p[1]+(B+.5)*d;D<E&&(E=D),D>C&&(C=D),M<f&&(f=M),M>j&&(j=M),k<S&&(S=k),k>I&&(I=k),R=!0}}if(i.deleteTexture(y.tex),i.deleteFramebuffer(y.fbo),i.deleteProgram(y.prog),!R)return null;const L=.15,G=(C-E)*(1+L),h=(j-f)*(1+L),c=(I-S)*(1+L),_=Math.max(G,h,c,.5);return{center:[(E+C)/2,(f+j)/2,(S+I)/2],size:[_,_,_]}}finally{(b=i.getExtension("WEBGL_lose_context"))==null||b.loseContext()}}function Bn(){const e=q(u=>u.bboxCenter),t=q(u=>u.bboxSize),o=q(u=>u.setBboxCenter),a=q(u=>u.setBboxSize),s=q(u=>u.resetBounds),[r,n]=de.useState(!1),i=u=>{o([u.x,u.y,u.z??0])},l=de.useMemo(()=>new He(t[0],t[1],t[2]),[t[0],t[1],t[2]]),m=de.useCallback(u=>{a([u.x,u.y,u.z])},[a]),p=async()=>{const u=q.getState(),d=u.loadedDefinition||Be.get(u.selectedFormulaId);if(d){n(!0);try{const g=Wt(u),b=u.qualitySettings,y={estimator:b.estimator,distanceMetric:b.distanceMetric},v=await zn(d,u.formulaParams,u.iters,u.formulaParams.paramA||8,g,y,b.surfaceThreshold);v&&(o(v.center),a(v.size))}catch(g){console.error("Auto-fit failed:",g)}finally{n(!1)}}};return x.jsxs("div",{className:"flex flex-col gap-px mt-1",children:[x.jsx($t,{label:"Center",value:{x:e[0],y:e[1],z:e[2]},onChange:i,axisConfig:{min:-100,max:100,step:.1},showDualAxisPads:!1}),x.jsx(fa,{label:"Size",value:l,onChange:m,min:.1,max:100,step:.1,showDualAxisPads:!1,linkable:!0}),x.jsxs("div",{className:"flex items-center gap-2 mt-1 px-0.5",children:[x.jsx("button",{onClick:s,className:"text-[10px] px-2 py-0.5 bg-line/10 text-fg-tertiary border border-line/10 rounded-sm hover:bg-line/15 cursor-pointer",children:"Reset"}),x.jsx("button",{onClick:p,disabled:r,className:"text-[10px] px-2 py-0.5 bg-ok/40 text-ok border border-ok/30 rounded-sm hover:bg-ok/40 cursor-pointer disabled:opacity-50 disabled:cursor-default",children:r?"Fitting...":"Auto-fit"}),x.jsxs("span",{className:"text-[10px] text-fg-faint",children:[t[0].toFixed(1)," × ",t[1].toFixed(1)," × ",t[2].toFixed(1)]})]})]})}const Eo={info:"text-fg-muted",phase:"text-emerald-400 font-bold",data:"text-sky-400",warn:"text-amber-400",error:"text-red-400 font-bold",success:"text-emerald-400",mem:"text-pink-300"},On=()=>{const e=q(f=>f.status),t=q(f=>f.progress),o=q(f=>f.phaseName),a=q(f=>f.phaseProgress),s=q(f=>f.memoryBlocks),r=q(f=>f.logEntries),n=q(f=>f.clearLog),i=q(f=>f.lastMesh),l=q(f=>f.lastTimings),m=q(f=>f.smoothingSkipped),p=q(f=>f.useNarrowBand),u=q(f=>f.resolution),d=q(f=>f.newton),g=q(f=>f.isRunning),b=de.useRef(null);de.useEffect(()=>{var f;(f=b.current)==null||f.scrollIntoView({behavior:"smooth"})},[r.length]);const y=s.reduce((f,S)=>f+(S.freed?0:S.mb),0),v=Math.max(1,...s.map(f=>f.mb)),E=()=>{const f=r.map(S=>`[${S.time}] ${S.msg}`).join(`
`);navigator.clipboard.writeText(f).catch(()=>{})};return x.jsxs("div",{className:"font-mono flex flex-col gap-2",children:[e&&x.jsx("div",{className:"text-[13px] text-warn font-bold",children:e}),x.jsx("div",{className:"h-1 bg-surface-header rounded overflow-hidden",children:x.jsx("div",{className:"h-full bg-gradient-to-r from-emerald-700 to-emerald-400 transition-[width] duration-300",style:{width:`${Math.min(100,Math.max(0,t))}%`}})}),o&&x.jsx("div",{className:"text-[11px] text-fg-dim",children:o}),x.jsx("div",{className:"h-[3px] bg-surface-header rounded overflow-hidden",children:x.jsx("div",{className:"h-full bg-gradient-to-r from-sky-700 to-sky-400 transition-[width] duration-300",style:{width:`${Math.min(100,Math.max(0,a))}%`}})}),i&&l&&!g&&x.jsxs("div",{className:"text-[11px] leading-relaxed bg-surface-section border border-line/10 rounded px-2 py-1.5",children:[x.jsxs("span",{className:"text-emerald-400",children:[u,"³ · ",i.vertexCount.toLocaleString()," vertices · ",i.faceCount.toLocaleString()," faces"]})," · ",x.jsxs("span",{className:"text-sky-400",children:[Math.round((i.positions.byteLength+i.normals.byteLength+i.indices.byteLength)/(1024*1024))," MB mesh"]}),d&&x.jsx("span",{className:"text-fg-muted",children:" · Newton projected"}),m&&x.jsx("span",{className:"text-warn",children:" · smoothing skipped (>5M verts)"}),x.jsx("br",{}),x.jsxs("span",{className:"text-fg-dim",children:[p?`Coarse: ${(l.coarse/1e3).toFixed(1)}s · Fine: ${(l.fine/1e3).toFixed(1)}s`:`SDF: ${(l.sdf/1e3).toFixed(1)}s`," · ","DC: ",(l.dc/1e3).toFixed(1),"s",l.newton>100&&` · Newton: ${(l.newton/1e3).toFixed(1)}s`," · ","Post: ",(l.post/1e3).toFixed(1),"s"," · ","Color: ",(l.color/1e3).toFixed(1),"s"," · ","Total: ",(l.total/1e3).toFixed(1),"s"]})]}),s.length>0&&x.jsxs("div",{children:[x.jsx("div",{className:"flex gap-px h-[18px] rounded overflow-hidden",children:s.map(f=>x.jsx("div",{title:`${f.label}: ${f.mb} MB${f.freed?" (freed)":""}`,className:"flex items-center justify-center text-[9px] text-black font-bold overflow-hidden whitespace-nowrap rounded-sm transition-opacity",style:{flex:Math.max(f.mb/v,.08),background:f.color,opacity:f.freed?.25:1},children:f.label},f.id))}),x.jsxs("div",{className:"text-[10px] text-fg-faint mt-0.5",children:["Memory: ",y," MB active"]})]}),r.length>0&&x.jsxs("div",{children:[x.jsxs("div",{className:"max-h-[200px] overflow-y-auto bg-surface border border-line/10 rounded p-1.5 text-[11px] leading-relaxed",children:[r.map((f,S)=>x.jsxs("div",{className:Eo[f.type]||Eo.info,children:[x.jsx("span",{className:"text-fg-faint",children:f.time})," ",f.msg]},S)),x.jsx("div",{ref:b})]}),x.jsxs("div",{className:"flex gap-1.5 mt-1",children:[x.jsx("button",{onClick:E,className:"text-[10px] px-2 py-0.5 bg-line/10 text-fg-muted border border-line/10 rounded-sm hover:bg-line/15 cursor-pointer",children:"Copy"}),x.jsx("button",{onClick:n,className:"text-[10px] px-2 py-0.5 bg-line/10 text-fg-muted border border-line/10 rounded-sm hover:bg-line/15 cursor-pointer",children:"Clear"})]})]})]})};function Nn(e,t,o){let a=0;for(let s=0;s<e.length;s++)e[s]<-o&&(e[s]=o,a++);return a}function Un(e,t){let o=0;return e.blocks.forEach(a=>{for(let s=0;s<a.length;s++)a[s]<-t&&(a[s]=t,o++)}),o}function To(e,t,o,a,s){const r=new Float32Array(e.length);for(let i=0;i<o;i++)for(let l=0;l<o;l++){const m=i*o*o+l*o;for(let p=0;p<o;p++){let u=e[m+p];for(let d=-a;d<=a;d++){const g=p+d;g>=0&&g<o&&(u=s(u,e[m+g]))}r[m+p]=u}}const n=new Float32Array(e.length);for(let i=0;i<o;i++)for(let l=0;l<o;l++)for(let m=0;m<o;m++){const p=i*o*o+m*o+l;let u=r[p];for(let d=-a;d<=a;d++){const g=m+d;g>=0&&g<o&&(u=s(u,r[i*o*o+g*o+l]))}n[p]=u}for(let i=0;i<o;i++)for(let l=0;l<o;l++)for(let m=0;m<o;m++){const p=m*o*o+i*o+l;let u=n[p];for(let d=-a;d<=a;d++){const g=m+d;g>=0&&g<o&&(u=s(u,n[g*o*o+i*o+l]))}t[p]=u}}async function jn(e,t,o,a){const s=a||(()=>{});if(o<=0)return;const r=Math.round(o),n=t*t*t,i=new Float32Array(n);s(0),To(e,i,t,r,Math.min),s(25),await new Promise(l=>{setTimeout(l,0)}),To(i,e,t,r,Math.max),s(50)}async function Gn(e,t,o){const a=o||(()=>{});if(t<=0)return;const s=Math.round(t);e.N;const r=e.blockSize;for(let n=0;n<2;n++){const i=n===0?Math.min:Math.max,l=new Map;e.blocks.forEach((m,p)=>{const u=new Float32Array(m.length),d=e.blocksPerAxis,g=p%d,b=(p/d|0)%d,y=p/(d*d)|0,v=g*r,E=b*r,f=y*r;for(let S=0;S<r;S++)for(let C=0;C<r;C++)for(let j=0;j<r;j++){let I=m[(S*r+C)*r+j];for(let R=-s;R<=s;R++)for(let L=-s;L<=s;L++)for(let G=-s;G<=s;G++){const h=v+j+G,c=E+C+L,_=f+S+R;I=i(I,e.get(h,c,_))}u[(S*r+C)*r+j]=I}l.set(p,u)}),l.forEach((m,p)=>{e.blocks.set(p,m)}),a(n===0?50:100),await new Promise(m=>{setTimeout(m,0)})}}async function Vn(e,t,o,a){const s=o||(()=>{}),r=a||(()=>{}),n=t*t*t,i=n+7>>3,l=new Uint8Array(i),m=(L,G,h)=>(h*t+G)*t+L,p=L=>(l[L>>3]&1<<(L&7))!==0,u=L=>{l[L>>3]|=1<<(L&7)};let d=Math.min(n,4*1024*1024),g=new Int32Array(d),b=0,y=0,v=0;const E=L=>{if(v>=d){const G=d*2,h=new Int32Array(G);for(let c=0;c<v;c++)h[c]=g[(b+c)%d];g=h,b=0,y=v,d=G}g[y]=L,y=(y+1)%d,v++},f=()=>{const L=g[b];return b=(b+1)%d,v--,L};for(let L=0;L<t;L++)for(let G=0;G<t;G++)for(let h=0;h<t;h++)if(h===0||h===t-1||G===0||G===t-1||L===0||L===t-1){const c=m(h,G,L);e[c]>=0&&!p(c)&&(u(c),E(c))}s(5);let S=0;const C=[-1,1,0,0,0,0],j=[0,0,-1,1,0,0],I=[0,0,0,0,-1,1];for(;v>0;){const L=f(),G=L%t,h=(L/t|0)%t,c=L/(t*t)|0;for(let _=0;_<6;_++){const F=G+C[_],k=h+j[_],B=c+I[_];if(F<0||k<0||B<0||F>=t||k>=t||B>=t)continue;const T=m(F,k,B);p(T)||e[T]>=0&&(u(T),E(T))}S++,S&1048575||(s(5+Math.round(85*S/n)),await new Promise(_=>{setTimeout(_,0)}),r())}let R=0;for(let L=0;L<n;L++)e[L]>=0&&!p(L)&&(e[L]=-Math.abs(e[L])-.001,R++);return s(100),R}async function $n(e,t,o,a){const s=o||(()=>{}),r=a||(()=>{}),n=e.N,i=e.blockSize,l=e.blocksPerAxis,m=e.blockCellCount+7>>3;function p(z,w,O,A){if(w<0||O<0||A<0||w>=n||O>=n||A>=n)return!1;const P=w/i|0,$=O/i|0,X=A/i|0,H=(X*l+$)*l+P,V=z.get(H);if(!V)return!1;const U=w-P*i,K=O-$*i,ae=((A-X*i)*i+K)*i+U;return(V[ae>>3]&1<<(ae&7))!==0}function u(z,w,O,A){const P=w/i|0,$=O/i|0,X=A/i|0,H=(X*l+$)*l+P,V=z.get(H);if(!V)return;const U=w-P*i,K=O-$*i,ae=((A-X*i)*i+K)*i+U;V[ae>>3]|=1<<(ae&7)}let d=2*1024*1024,g=new Int32Array(d),b=new Uint8Array(d),y=0,v=0;function E(){const z=v-y,w=d*2,O=new Int32Array(w),A=new Uint8Array(w);for(let P=0;P<z;P++)O[P]=g[(y+P)%d],A[P]=b[(y+P)%d];g=O,b=A,y=0,v=z,d=w}function f(z,w){v-y>=d-1&&E(),g[v%d]=z,b[v%d]=w,v++}function S(){const z=g[y%d],w=b[y%d];return y++,{coord:z,dist:w}}let C=2*1024*1024,j=new Int32Array(C),I=0,R=0;function L(){const z=R-I,w=C*2,O=new Int32Array(w);for(let A=0;A<z;A++)O[A]=j[(I+A)%C];j=O,I=0,R=z,C=w}function G(z){R-I>=C-1&&L(),j[R++%C]=z}function h(){return j[I++%C]}const c=new Map;e.blocks.forEach((z,w)=>{const O=new Uint8Array(m);for(let A=0;A<z.length;A++)z[A]<0&&(O[A>>3]|=1<<(A&7));c.set(w,O)});let _=0;e.blocks.forEach((z,w)=>{const O=w%l,A=(w/l|0)%l,P=w/(l*l)|0,$=O*i,X=A*i,H=P*i;for(let V=0;V<i;V++)for(let U=0;U<i;U++)for(let K=0;K<i;K++){const J=(V*i+U)*i+K;if(z[J]<0)continue;const ae=$+K,ee=X+U,te=H+V;let re=!1;for(let ie=0;ie<6&&!re;ie++){const le=ae+(ie===0?-1:ie===1?1:0),ve=ee+(ie===2?-1:ie===3?1:0),W=te+(ie===4?-1:ie===5?1:0);e.get(le,ve,W)<0&&(re=!0)}re&&(u(c,ae,ee,te),f((te*n+ee)*n+ae,1),_++)}}),console.log("[CavityFill] Dilate by "+t+": "+_+" surface seeds"),s(5);let F=0,k=0;for(;y<v;){const z=S(),w=z.coord,O=z.dist,A=w%n,P=(w/n|0)%n,$=w/(n*n)|0;for(let X=0;X<6;X++){const H=A+(X===0?-1:X===1?1:0),V=P+(X===2?-1:X===3?1:0),U=$+(X===4?-1:X===5?1:0);H<0||V<0||U<0||H>=n||V>=n||U>=n||p(c,H,V,U)||(u(c,H,V,U),F++,O+1<t&&f((U*n+V)*n+H,O+1))}++k&262143||(s(5+Math.round(20*Math.min(1,F/(_*t+1)))),await new Promise(X=>{setTimeout(X,0)}),r())}console.log("[CavityFill] Dilate done: "+F+" cells expanded"),s(30);const B=new Map;e.blocks.forEach((z,w)=>{B.set(w,new Uint8Array(m))}),e.blocks.forEach((z,w)=>{const O=c.get(w),A=w%l,P=(w/l|0)%l,$=w/(l*l)|0,X=A*i,H=P*i,V=$*i;for(let U=0;U<i;U++)for(let K=0;K<i;K++)for(let J=0;J<i;J++){const ae=(U*i+K)*i+J;if(O[ae>>3]&1<<(ae&7))continue;const ee=X+J,te=H+K,re=V+U;let ie=!1;if(ee===0||ee===n-1||te===0||te===n-1||re===0||re===n-1)ie=!0;else if(J===0||J===i-1||K===0||K===i-1||U===0||U===i-1)for(let le=0;le<6&&!ie;le++){const ve=ee+(le===0?-1:le===1?1:0),W=te+(le===2?-1:le===3?1:0),Y=re+(le===4?-1:le===5?1:0),oe=ve/i|0,ce=W/i|0,se=Y/i|0;e.hasBlock(oe,ce,se)||(ie=!0)}if(ie){const le=B.get(w);le[ae>>3]|=1<<(ae&7),G((re*n+te)*n+ee)}}}),console.log("[CavityFill] Flood fill: "+R+" boundary seeds"),s(40);let N=0,D=0;for(;I<R;){const z=h(),w=z%n,O=(z/n|0)%n,A=z/(n*n)|0;for(let P=0;P<6;P++){const $=w+(P===0?-1:P===1?1:0),X=O+(P===2?-1:P===3?1:0),H=A+(P===4?-1:P===5?1:0);if($<0||X<0||H<0||$>=n||X>=n||H>=n)continue;const V=$/i|0,U=X/i|0,K=H/i|0,J=(K*l+U)*l+V,ae=$-V*i,ee=X-U*i,re=((H-K*i)*i+ee)*i+ae,ie=B.get(J);ie&&(ie[re>>3]&1<<(re&7)||p(c,$,X,H)||(ie[re>>3]|=1<<(re&7),G((H*n+X)*n+$),N++))}++D&262143||(s(40+Math.round(40*N/(N+(R-I)+1))),await new Promise(P=>{setTimeout(P,0)}),r())}console.log("[CavityFill] Flood done: "+N+" cells reached"),s(85);let M=0;return e.blocks.forEach((z,w)=>{const O=B.get(w);for(let A=0;A<z.length;A++)z[A]>=0&&!(O[A>>3]&1<<(A&7))&&(z[A]=-Math.abs(z[A])-.001,M++)}),s(100),console.log("[CavityFill] Filled: "+M+" cavity cells"),{filled:M,dilated:F,seeds:_}}function Hn(e,t){const o=new Array(t);for(let s=0;s<t;s++)o[s]=new Set;for(let s=0,r=e.length;s<r;s+=3){const n=e[s],i=e[s+1],l=e[s+2];o[n].add(i),o[n].add(l),o[i].add(n),o[i].add(l),o[l].add(n),o[l].add(i)}const a=new Array(t);for(let s=0;s<t;s++){const r=o[s],n=new Uint32Array(r.size);let i=0;for(const l of r)n[i++]=l;a[s]=n}return a}function Mo(e,t,o,a){const s=t.length;a.set(e);for(let r=0;r<s;r++){const n=t[r],i=n.length;if(i===0)continue;const l=r*3,m=a[l],p=a[l+1],u=a[l+2];let d=0,g=0,b=0;for(let v=0;v<i;v++){const E=n[v]*3;d+=a[E]-m,g+=a[E+1]-p,b+=a[E+2]-u}const y=o/i;e[l]=m+d*y,e[l+1]=p+g*y,e[l+2]=u+b*y}}function Xn(e,t=.5,o=-.53,a=5){const s=Hn(e.indices,e.vertexCount),r=new Float32Array(e.positions.length);for(let n=0;n<a;n++)Mo(e.positions,s,t,r),Mo(e.positions,s,o,r);return e}function qn(e,t=1e-6){const o=e.positions,a=e.normals,s=e.indices,r=e.vertexCount,i=1/(t>0?t:1e-6),l=new Map,m=new Int32Array(r);m.fill(-1);const p=[],u=[];let d=0;function g(y,v,E){return y+","+v+","+E}for(let y=0;y<r;y++){const v=y*3,E=o[v],f=o[v+1],S=o[v+2],C=Math.floor(E*i),j=Math.floor(f*i),I=Math.floor(S*i);let R=!1;for(let h=-1;h<=1&&!R;h++)for(let c=-1;c<=1&&!R;c++)for(let _=-1;_<=1&&!R;_++){const F=g(C+h,j+c,I+_),k=l.get(F);if(k!==void 0)for(let B=0;B<k.length;B++){const T=k[B],N=T*3,D=o[N]-E,M=o[N+1]-f,z=o[N+2]-S;if(D*D+M*M+z*z<=t*t){m[y]=m[T],R=!0;break}}}R||(m[y]=d,p.push(E,f,S),u.push(a[v],a[v+1],a[v+2]),d++);const L=g(C,j,I),G=l.get(L);G===void 0?l.set(L,[y]):G.push(y)}const b=new Uint32Array(s.length);for(let y=0,v=s.length;y<v;y++)b[y]=m[s[y]];return{positions:new Float32Array(p),normals:new Float32Array(u),indices:b,vertexCount:d,faceCount:e.faceCount}}function Wn(e){const t=e.positions,o=e.indices,a=e.faceCount,s=[];for(let r=0;r<a;r++){const n=r*3,i=o[n]*3,l=o[n+1]*3,m=o[n+2]*3,p=t[l]-t[i],u=t[l+1]-t[i+1],d=t[l+2]-t[i+2],g=t[m]-t[i],b=t[m+1]-t[i+1],y=t[m+2]-t[i+2],v=u*y-d*b,E=d*g-p*y,f=p*b-u*g;v*v+E*E+f*f>=1e-20&&s.push(o[n],o[n+1],o[n+2])}return{positions:e.positions,normals:e.normals,indices:new Uint32Array(s),vertexCount:e.vertexCount,faceCount:s.length/3}}function Yn(e){const t=e.positions,o=e.indices,a=e.normals,s=e.vertexCount,r=e.faceCount;for(let n=0;n<s*3;n++)a[n]=0;for(let n=0;n<r;n++){const i=n*3,l=o[i],m=o[i+1],p=o[i+2],u=l*3,d=m*3,g=p*3,b=t[d]-t[u],y=t[d+1]-t[u+1],v=t[d+2]-t[u+2],E=t[g]-t[u],f=t[g+1]-t[u+1],S=t[g+2]-t[u+2],C=y*S-v*f,j=v*E-b*S,I=b*f-y*E;a[u]+=C,a[u+1]+=j,a[u+2]+=I,a[d]+=C,a[d+1]+=j,a[d+2]+=I,a[g]+=C,a[g+1]+=j,a[g+2]+=I}for(let n=0;n<s;n++){const i=n*3,l=a[i],m=a[i+1],p=a[i+2],u=Math.sqrt(l*l+m*m+p*p);if(u>1e-12){const d=1/u;a[i]*=d,a[i+1]*=d,a[i+2]*=d}}return e}function Kn(e){const t=e.positions,o=e.indices,a=e.vertexCount,s=e.faceCount;let r=0,n=0,i=0;for(let m=0;m<a;m++){const p=m*3;r+=t[p],n+=t[p+1],i+=t[p+2]}const l=1/a;r*=l,n*=l,i*=l;for(let m=0;m<s;m++){const p=m*3,u=o[p],d=o[p+1],g=o[p+2],b=u*3,y=d*3,v=g*3,E=(t[b]+t[y]+t[v])/3,f=(t[b+1]+t[y+1]+t[v+1])/3,S=(t[b+2]+t[y+2]+t[v+2])/3,C=t[y]-t[b],j=t[y+1]-t[b+1],I=t[y+2]-t[b+2],R=t[v]-t[b],L=t[v+1]-t[b+1],G=t[v+2]-t[b+2],h=j*G-I*L,c=I*R-C*G,_=C*L-j*R;if(h*(E-r)+c*(f-n)+_*(S-i)<0){const F=o[p+1];o[p+1]=o[p+2],o[p+2]=F}}return e}function Zn(e,t){const o=t??{},a=o.smoothing??!0,s=o.smoothIterations??5,r=o.lambda??.5,n=o.mu??-(r+.03);return o.mergeVertices&&(e=qn(e,o.mergeEpsilon??1e-6)),e.faceCount<5e6&&(e=Wn(e)),a&&s>0&&(e.vertexCount>5e6?console.warn("Skipping smoothing: "+e.vertexCount.toLocaleString()+" vertices too large (>5M limit)"):e=Xn(e,r,n,s)),o.consistentWinding&&(e=Kn(e)),e=Yn(e),e}class Jn{constructor(t){Q(this,"_buf");Q(this,"_view");Q(this,"_u8");Q(this,"_pos");t||(t=1024*1024),this._buf=new ArrayBuffer(t),this._view=new DataView(this._buf),this._u8=new Uint8Array(this._buf),this._pos=0}get pos(){return this._pos}set pos(t){this._pos=t}_grow(t){const o=this._pos+t;if(o<=this._buf.byteLength)return;let a=this._buf.byteLength;for(;a<o;)a*=2;const s=new ArrayBuffer(a);new Uint8Array(s).set(this._u8),this._buf=s,this._view=new DataView(this._buf),this._u8=new Uint8Array(this._buf)}u8(t){this._grow(1),this._view.setUint8(this._pos,t),this._pos+=1}u16(t){this._grow(2),this._view.setUint16(this._pos,t,!0),this._pos+=2}u32(t){this._grow(4),this._view.setUint32(this._pos,t,!0),this._pos+=4}i32(t){this._grow(4),this._view.setInt32(this._pos,t,!0),this._pos+=4}f32(t){this._grow(4),this._view.setFloat32(this._pos,t,!0),this._pos+=4}raw(t){const o=t.length;this._grow(o),this._u8.set(t,this._pos),this._pos+=o}str(t){const o=t.length;this._grow(o);for(let a=0;a<o;a++)this._u8[this._pos++]=t.charCodeAt(a)&127}strNull(t){this.str(t),this.u8(0)}pad(t){this.padWith(t,0)}padWith(t,o){const a=this._pos%t;if(a===0)return;const s=t-a;this._grow(s);for(let r=0;r<s;r++)this._u8[this._pos++]=o}bulkF32(t){const o=t.byteLength;this._grow(o),this._u8.set(new Uint8Array(t.buffer,t.byteOffset,o),this._pos),this._pos+=o}bulkU32(t){const o=t.byteLength;this._grow(o),this._u8.set(new Uint8Array(t.buffer,t.byteOffset,o),this._pos),this._pos+=o}bulkU8(t){this.raw(t)}result(){return this._buf.slice(0,this._pos)}}function Qn(e){const t=e.positions,o=e.normals,a=e.colors,s=e.indices,r=e.vertexCount,n=e.faceCount,i=a!=null&&a.length>0,l=[1/0,1/0,1/0],m=[-1/0,-1/0,-1/0];for(let w=0;w<r;w++){const O=t[w*3],A=t[w*3+1],P=t[w*3+2];O<l[0]&&(l[0]=O),A<l[1]&&(l[1]=A),P<l[2]&&(l[2]=P),O>m[0]&&(m[0]=O),A>m[1]&&(m[1]=A),P>m[2]&&(m[2]=P)}const p=r*12,u=r*12,d=i?r*16:0,g=n*3*4,b=0,y=p,v=p+u,E=p+u+d,f=p+u+d+g,S=(4-f%4)%4,C=f+S,j=[],I=[],R={};let L=0,G=0;j.push({buffer:0,byteOffset:b,byteLength:p,target:34962}),I.push({bufferView:L,byteOffset:0,componentType:5126,count:r,type:"VEC3",min:[l[0],l[1],l[2]],max:[m[0],m[1],m[2]]}),R.POSITION=G,L++,G++,j.push({buffer:0,byteOffset:y,byteLength:u,target:34962}),I.push({bufferView:L,byteOffset:0,componentType:5126,count:r,type:"VEC3"}),R.NORMAL=G,L++,G++,i&&(j.push({buffer:0,byteOffset:v,byteLength:d,target:34962}),I.push({bufferView:L,byteOffset:0,componentType:5126,count:r,type:"VEC4"}),R.COLOR_0=G,L++,G++);const h=G;j.push({buffer:0,byteOffset:E,byteLength:g,target:34963}),I.push({bufferView:L,byteOffset:0,componentType:5125,count:n*3,type:"SCALAR"});const c={attributes:R,indices:h,mode:4},_={asset:{version:"2.0",generator:"GMT Fractal Explorer"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[c]}],accessors:I,bufferViews:j,buffers:[{byteLength:f}]};i&&(_.materials=[{name:"FractalVertexColor",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:1}}],c.material=0);const F=JSON.stringify(_),k=(4-F.length%4)%4,B=F.length+k,T=20+B+8+C,N=20+B+8,D=new Jn(N+16);D.u32(1179937895),D.u32(2),D.u32(T),D.u32(B),D.u32(1313821514),D.str(F);for(let w=0;w<k;w++)D.u8(32);D.u32(C),D.u32(5130562);const M=w=>w.buffer.slice(w.byteOffset,w.byteOffset+w.byteLength),z=[D._buf.slice(0,D._pos),M(t),M(o)];if(i){const w=new Float32Array(r*4);for(let O=0;O<r*4;O++)w[O]=a[O]/255;z.push(w.buffer)}return z.push(M(s)),S>0&&z.push(new ArrayBuffer(S)),new Blob(z,{type:"application/octet-stream"})}async function es(e,t){const o=t||function(){},a=e.positions,s=e.indices,r=e.faceCount,n=new ArrayBuffer(84),i=new DataView(n),l="Fractal Mesh Export - GMT Fractal Explorer";for(let d=0;d<l.length;d++)i.setUint8(d,l.charCodeAt(d)&127);for(let d=l.length;d<80;d++)i.setUint8(d,32);i.setUint32(80,r,!0);const m=[new Uint8Array(n)],p=65536,u=Math.ceil(r/p);for(let d=0;d<r;d+=p){const g=Math.min(d+p,r),b=g-d,y=new ArrayBuffer(b*50),v=new DataView(y);let E=0;for(let S=d;S<g;S++){const C=s[S*3],j=s[S*3+1],I=s[S*3+2],R=a[C*3],L=a[C*3+1],G=a[C*3+2],h=a[j*3],c=a[j*3+1],_=a[j*3+2],F=a[I*3],k=a[I*3+1],B=a[I*3+2],T=h-R,N=c-L,D=_-G,M=F-R,z=k-L,w=B-G;let O=N*w-D*z,A=D*M-T*w,P=T*z-N*M;const $=Math.sqrt(O*O+A*A+P*P);$>1e-12&&(O/=$,A/=$,P/=$),v.setFloat32(E,O,!0),v.setFloat32(E+4,A,!0),v.setFloat32(E+8,P,!0),v.setFloat32(E+12,R,!0),v.setFloat32(E+16,L,!0),v.setFloat32(E+20,G,!0),v.setFloat32(E+24,h,!0),v.setFloat32(E+28,c,!0),v.setFloat32(E+32,_,!0),v.setFloat32(E+36,F,!0),v.setFloat32(E+40,k,!0),v.setFloat32(E+44,B,!0),v.setUint16(E+48,0,!0),E+=50}m.push(new Uint8Array(y));const f=d/p|0;f&7||(o(Math.round(100*(f+1)/u)),await new Promise(function(S){setTimeout(S,0)}))}return o(100),new Blob(m,{type:"application/octet-stream"})}function Ao(e,t){if(t==="stl")return 84+e.faceCount*50;{const a=e.colors!=null&&e.colors.length>0?e.vertexCount*16:0;return 1024+e.vertexCount*24+a+e.faceCount*12}}function ts(e,t){const o=document.createElement("a");o.href=URL.createObjectURL(e),o.download=t,document.body.appendChild(o),o.click(),document.body.removeChild(o),URL.revokeObjectURL(o.href)}function ke(e){return e.tick?e.tick():new Promise(t=>setTimeout(t,0))}async function os(e,t){const{N:o,iters:a,smoothPasses:s,useNewton:r,newtonSteps:n,smoothLambda:i,definition:l,formulaParams:m,power:p,deType:u,deSamples:d,zSubSlices:g,minFeatureSel:b,closingRadius:y,colorSamples:v,colorJitterMul:E,cavityFillMode:f,cavityFillLevel:S,gridMin:C,gridMax:j,boundsRange:I,weave:R,estimator:L,distanceMetric:G}=e;let h=e.surfaceThreshold??0;const _=(u==="auto"?Zt(l):u)==="ifs"&&L!==void 0&&L>=1.5&&L<2.5?1:L,F=_!==void 0||G!==void 0?{estimator:_??0,distanceMetric:G??0}:void 0,k={log:t.log,setStatus:t.setStatus,setProgress:t.setProgress,setPhase:t.setPhase,tick:t.tick,onSlicePreview:t.onSlicePreview},B=o>256,T=I/o,N=performance.now();let D=null,M=null,z,w,O=0,A=0,P=0,$=0,X=0,H=0,V=null,U=null,K=!1,J=!1;const ae=l.name||l.id||"unknown";t.log("=== Generate: "+ae+" ===","phase"),t.log("Resolution: "+o+"³ | Iterations: "+a+" | DE: "+u+" | SS: "+d+"³="+d*d*d+(g>1?" | Z-SS: "+g:"")+" | Newton: "+(r?n+" steps":"off")+" | Smooth: "+s+"×λ"+i+(v>1?" | Color-SS: "+v+"×r"+E:"")+" | MinFeat: "+b+" | CavityFill: "+(f==="escape"?"escape-test":S+"x")+" | Closing: "+y,"data"),t.log("Params: "+JSON.stringify(m).substring(0,200),"data"),t.log("Bounds: min=["+C[0].toFixed(2)+","+C[1].toFixed(2)+","+C[2].toFixed(2)+"] max=["+j[0].toFixed(2)+","+j[1].toFixed(2)+","+j[2].toFixed(2)+"] range="+I.toFixed(2),"data");let ee;if(u==="ifs")ee=Math.ceil(Math.log2(I/T));else{const te=Math.max(p,2);ee=Math.ceil(Math.log(I/T)/Math.log(te))}a>ee+2&&t.log("Note: At "+o+"³ (voxel="+T.toFixed(5)+"), ~"+ee+" iterations resolve detail at voxel scale. Using "+a+" adds "+(a-ee)+" levels of sub-voxel interior detail. Min Feature filter will clamp this. Consider reducing iterations for faster export.","warn");try{try{if(t.log("[Phase 1] GPU SDF Sampling","phase"),t.setPhase("Phase 1: SDF Sampling",0),t.memAlloc("webgl","WebGL",8,t.MEM_COLORS.webgl),t.setStatus("Initializing WebGL2..."),await ke(t),M=bt(),t.log("WebGL2 initialized (max texture: "+M.getParameter(M.MAX_TEXTURE_SIZE)+")","info"),B){t.log("Pass 1: Coarse SDF 128³ ("+(128*128*128*4/(1024*1024)).toFixed(1)+" MB)","info"),t.setStatus("Pass 1: Coarse SDF (128³)..."),await ke(t);const Y=et(M,Math.min(128,2048),l,d,t.log,R,F),oe=Math.round(128*128*128*4/(1024*1024));t.memAlloc("coarseGrid","Coarse SDF",oe,t.MEM_COLORS.coarseGrid);let ce=await Co(M,Y,128,p,a,m,C,j,0,10,1,null,null,k,R,h);z=performance.now();let se=0,Z=0,ne=1/0;for(let ue=0;ue<ce.length;ue++){const Se=ce[ue];Se>=0?se++:Z++,Se<ne&&(ne=Se)}if(t.log("Coarse: "+se.toLocaleString()+" outside, "+Z.toLocaleString()+" inside ("+((z-N)/1e3).toFixed(1)+"s)","data"),Z===0&&ne<10&&h===0){const ue=I/128,Se=ne+ue*2;t.log("Auto-threshold: DE always positive (IFS/surface fractal), min="+ne.toFixed(6)+" → threshold="+Se.toFixed(6)+". Set “Surface Threshold” in Quality to control shell thickness.","warn");for(let ye=0;ye<ce.length;ye++)ce[ye]-=Se;h=Se,Z=0;for(let ye=0;ye<ce.length;ye++)ce[ye]<0&&Z++;t.log("After auto-threshold: "+Z.toLocaleString()+" interior coarse cells","data")}else Z===0&&t.log("WARNING: No interior voxels in coarse grid — surface may not be found","warn");t.setStatus("Building narrow band for "+o+"³..."),await ke(t);const fe=dn(ce,128,o,8,2);ce=null,t.memFree("coarseGrid"),V=fe.grid;const pe=Math.pow(o/V.blockSize,3),be=(V.allocatedCount/pe*100).toFixed(1),Re=Math.round(V.memoryMB());t.memAlloc("sparseGrid","Sparse SDF",Re,t.MEM_COLORS.sparseGrid),t.log("Narrow band: "+V.allocatedCount.toLocaleString()+" blocks ("+be+"% of "+pe.toLocaleString()+"), "+Re+" MB","data"),t.log("Pass 2: Fine SDF "+o+"³ (narrow-band, "+V.memoryMB().toFixed(0)+" MB allocated)","info"),t.setStatus("Pass 2: Fine SDF ("+o+"³ narrow-band)..."),await ke(t),M.deleteTexture(Y.tex),M.deleteFramebuffer(Y.fbo);const Ae=et(M,Math.min(o,2048),l,d,t.log,R,F);await Ln(M,Ae,V,p,a,m,C,j,10,25,k,R,h),O=performance.now(),w=O,t.log("Fine sampling done: "+((w-z)/1e3).toFixed(1)+"s","success")}else{const W=Math.round(o*o*o*4/1048576);t.memAlloc("sdfGrid","SDF Grid",W,t.MEM_COLORS.sdfGrid),t.log("Dense SDF "+o+"³ ("+W+" MB grid)","info");const Y=await Qo(M,l,m,o,p,a,C,j,T,k,R,F,h),oe=et(M,Math.min(o,2048),l,d,t.log,R,F);U=await Co(M,oe,o,p,a,m,C,j,0,35,g,Y.zSliceMin,Y.zSliceMax,k,R,h),O=performance.now();let ce=0,se=0,Z=0;for(let ne=0;ne<U.length;ne++){const fe=U[ne];isNaN(fe)?Z++:fe>0?ce++:se++}if(t.log("SDF: "+ce.toLocaleString()+" outside, "+se.toLocaleString()+" inside"+(Z>0?", "+Z+" NaN!":"")+" ("+((O-N)/1e3).toFixed(1)+"s)","data"),se===0&&h===0){let ne=1/0;for(let fe=0;fe<U.length;fe++)U[fe]<ne&&(ne=U[fe]);if(ne<10){const fe=ne+T*2;t.log("Auto-threshold: DE always positive (IFS/surface fractal), min="+ne.toFixed(6)+" → threshold="+fe.toFixed(6)+". Set “Surface Threshold” in Quality to control shell thickness.","warn");for(let pe=0;pe<U.length;pe++)U[pe]-=fe;h=fe}}}}catch(W){t.checkCancel();const Y=W;throw t.log("PHASE 1 FAILED: "+Y.message,"error"),t.log(Y.stack||"","error"),t.setStatus("Error in SDF sampling: "+Y.message),W}t.checkCancel();let te=0;b==="auto"?te=T*1.5:parseFloat(b)>0&&(te=T*parseFloat(b));{let W=1/0,Y=-1/0,oe=0,ce=0;if(B&&V)V.blocks.forEach(se=>{for(let Z=0;Z<se.length;Z++){const ne=se[Z];ne<W&&(W=ne),ne>Y&&(Y=ne),ne<0&&oe++,ce++}});else if(U){ce=U.length;for(let se=0;se<U.length;se++){const Z=U[se];Z<W&&(W=Z),Z>Y&&(Y=Z),Z<0&&oe++}}if(t.log("SDF range: ["+W.toFixed(6)+", "+Y.toFixed(6)+"] | "+oe.toLocaleString()+" interior cells of "+ce.toLocaleString()+" | threshold="+(te>0?te.toFixed(6):"off"),"data"),oe===0&&W>0&&W<10){const se=W+T*2;if(t.log("Auto-threshold: no interior found, SDF min="+W.toFixed(6)+" → applying threshold "+se.toFixed(6)+" (set Surface Threshold manually to control shell thickness)","warn"),B&&V)V.blocks.forEach(Z=>{for(let ne=0;ne<Z.length;ne++)Z[ne]-=se});else if(U)for(let Z=0;Z<U.length;Z++)U[Z]-=se;oe=B&&V?(()=>{let Z=0;return V.blocks.forEach(ne=>{for(let fe=0;fe<ne.length;fe++)ne[fe]<0&&Z++}),Z})():U?U.reduce((Z,ne)=>Z+(ne<0?1:0),0):0,t.log("After auto-threshold: "+oe.toLocaleString()+" interior cells","data")}if(S>0||te>0||y>0){if(t.log("[Phase 1b] SDF Filtering","phase"),t.setPhase("Phase 1b: SDF Filtering",0),t.setStatus("Filtering SDF..."),await ke(t),S>0){if(f==="escape"&&B&&V&&M){t.setStatus("Cavity fill (escape test)..."),t.setPhase("Phase 1b: Escape Test",0);const se=await _n(M,V,l,p,a,m,C,j,k,ne=>{t.setPhase("Phase 1b: Escape Test",ne)},R);let Z=0;V.blocks.forEach((ne,fe)=>{const pe=se.escapeMap.get(fe);if(pe)for(let be=0;be<ne.length;be++)ne[be]>=0&&pe[be>>3]&1<<(be&7)&&(ne[be]=-Math.abs(ne[be])-.001,Z++)}),t.log("Cavity fill (escape test): "+se.solidCount.toLocaleString()+" escape-interior cells, "+Z.toLocaleString()+" positive cells filled","data")}else if(B&&V){t.setStatus("Cavity fill (dilate r="+S+", then flood)..."),t.setPhase("Phase 1b: Cavity Fill",0);const se=await $n(V,S,Z=>{t.setPhase("Phase 1b: Cavity Fill (r="+S+")",Z)},()=>{t.checkCancel()});t.log("Cavity fill: dilate="+S+" | "+se.dilated.toLocaleString()+" dilated, "+se.filled.toLocaleString()+" filled solid","data")}else if(U){t.setStatus("Cavity fill (flood)..."),t.setPhase("Phase 1b: Cavity Fill",0);const se=await Vn(U,o,Z=>{t.setPhase("Phase 1b: Cavity Fill",Z)},()=>{t.checkCancel()});t.log("Cavity fill: "+se.toLocaleString()+" cells filled solid","data")}}if(te>0){let se;B&&V?se=Un(V,te):U?se=Nn(U,o,te):se=0,t.log("Min feature clamp: threshold="+te.toFixed(6)+" ("+(te/T).toFixed(1)+"x voxel), "+se.toLocaleString()+" cells clamped","data")}y>0&&(t.setStatus("Morphological closing (r="+y+" voxels)..."),B&&V?await Gn(V,y,se=>{t.setPhase("Phase 1b: Morph Closing",se)}):U&&await jn(U,o,y,se=>{t.setPhase("Phase 1b: Morph Closing",se)}),t.log("Morphological closing: radius="+y+" voxels","data")),t.setPhase("Phase 1b: SDF Filtering",100)}}t.checkCancel();try{if(t.log("[Phase 2] Dual Contouring","phase"),t.setPhase("Phase 2: Dual Contouring",0),t.setProgress(35),await ke(t),B&&V)t.setStatus("Dual contouring (sparse, "+o+"³)..."),D=await hn(V,C,j,(se,Z)=>{t.setProgress(35+Math.round(Z*.25)),t.setPhase("Phase 2: Dual Contouring",Z)});else if(U){t.setStatus("Dual contouring ("+o+"³)...");const ce=Math.round(Math.log2(o));D=await cn(U,o,C,j,ce,(Z,ne)=>{t.setProgress(35+Math.round(ne*.25)),t.setPhase("Phase 2: Dual Contouring",ne)}),U=null,t.memFree("sdfGrid")}if(A=performance.now(),!D||D.vertexCount===0)return t.log("No surface found — check parameters and bounds","error"),t.setStatus("No surface found! Try different parameters."),{mesh:null,timings:null,baseName:"",newtonApplied:!1,useNarrowBand:B,gl:M};t.log("DC result: "+D.vertexCount.toLocaleString()+" vertices, "+D.faceCount.toLocaleString()+" faces ("+((A-O)/1e3).toFixed(1)+"s)","data");const W=(D.positions.byteLength/(1024*1024)).toFixed(0),Y=(D.normals.byteLength/(1024*1024)).toFixed(0),oe=(D.indices.byteLength/(1024*1024)).toFixed(0);t.log("Mesh memory: positions="+W+"MB normals="+Y+"MB indices="+oe+"MB (total "+(parseInt(W)+parseInt(Y)+parseInt(oe))+"MB)","mem"),V&&(V=null,t.memFree("sparseGrid"),t.log("Sparse grid freed","mem")),t.memAlloc("meshPos","Positions",parseInt(W),t.MEM_COLORS.meshPos),t.memAlloc("meshNrm","Normals",parseInt(Y),t.MEM_COLORS.meshNrm),t.memAlloc("meshIdx","Indices",parseInt(oe),t.MEM_COLORS.meshIdx),t.setStatus("Mesh: "+D.vertexCount.toLocaleString()+" verts, "+D.faceCount.toLocaleString()+" faces"),t.setProgress(60),await ke(t)}catch(W){t.checkCancel();const Y=W;throw t.log("PHASE 2 FAILED: "+Y.message,"error"),t.log(Y.stack||"","error"),t.setStatus("Error in dual contouring: "+Y.message),W}t.checkCancel(),H=A;const re=I/o;if(r&&D&&M)try{t.log("[Phase 3] Newton Projection","phase"),t.setPhase("Phase 3: Newton Projection",0),t.log("Mode: GPU (float32, generic formula) — "+D.vertexCount.toLocaleString()+" vertices","info");const W=Math.ceil(Math.sqrt(D.vertexCount));t.log("Newton texture: "+W+"x"+W+" ("+(W*W*16*3/(1024*1024)).toFixed(0)+" MB GPU)","mem"),t.setStatus("GPU Newton projection ("+D.vertexCount.toLocaleString()+" vertices)..."),t.setPhase("Phase 3: Newton Projection",50),await ke(t),kn(M,D,l,m,p,a,re,n,t.log,R),H=performance.now(),J=!0,t.setPhase("Phase 3: Newton Projection",100),t.log("GPU Newton done: "+((H-A)/1e3).toFixed(1)+"s","success")}catch(W){t.checkCancel(),H=performance.now();const Y=W;t.log("Newton FAILED: "+Y.message,"error"),t.log(Y.stack||"","error"),t.setStatus("Newton failed — continuing without projection"),await ke(t)}t.setProgress(70),t.checkCancel();try{t.log("[Phase 4] Post-processing","phase"),t.setPhase("Phase 4: Post-processing",0),t.setStatus("Post-processing (smoothing, normals)..."),await ke(t),K=D.vertexCount>5e6,K&&t.log("Large mesh ("+D.vertexCount.toLocaleString()+" verts) — smoothing disabled to avoid OOM","warn"),D=Zn(D,{smoothing:s>0,smoothIterations:s,lambda:i}),P=performance.now(),t.setPhase("Phase 4: Post-processing",100),t.log("Post-processing done: "+((P-H)/1e3).toFixed(1)+"s","success")}catch(W){t.checkCancel(),P=performance.now();const Y=W;throw t.log("PHASE 4 FAILED: "+Y.message,"error"),t.log(Y.stack||"","error"),t.setStatus("Error in post-processing: "+Y.message),W}t.setProgress(80),t.checkCancel();try{t.log("[Phase 5] Vertex Coloring","phase"),t.setPhase("Phase 5: Vertex Coloring",0),t.setStatus("Colorizing vertices..."),await ke(t),(!M||M.isContextLost())&&(t.log("Re-initializing WebGL for colorizer","warn"),M=bt());const W=T*E;D.colors=await In(M,D,l,m,p,a,v,W,k,R),$=performance.now(),t.setPhase("Phase 5: Vertex Coloring",100);const Y=(D.vertexCount*3/(1024*1024)).toFixed(1);t.memAlloc("meshCol","Colors",parseFloat(Y),t.MEM_COLORS.meshCol),t.log("Coloring done: "+(($-P)/1e3).toFixed(1)+"s"+(v>1?" ("+v+" samples)":""),"success")}catch(W){t.checkCancel(),$=performance.now();const Y=W;t.log("PHASE 5 FAILED: "+Y.message,"error"),t.log(Y.stack||"","error"),t.log("Continuing without vertex colors","warn")}t.setProgress(90),t.checkCancel(),X=performance.now(),t.setProgress(100),t.setPhase("Complete",100),t.setStatus("Done — choose format and export");const ie=((X-N)/1e3).toFixed(1);t.log("=== Complete in "+ie+"s ===","phase");const le=(l.name||l.id||"fractal").toLowerCase().replace(/\s+/g,"-"),ve={total:X-N,sdf:O-N,coarse:z?z-N:0,fine:w&&z?w-z:0,dc:A-O,newton:H-A,post:P-H,color:$-P};return{mesh:D,baseName:le,smoothingSkipped:K,newtonApplied:J,timings:ve,useNarrowBand:B,gl:M}}catch(te){if(M)try{const re=M.getExtension("WEBGL_lose_context");re&&re.loseContext()}catch{}throw te}}async function as(e,t,o,a,s){const r=performance.now();let n,i;if(s.log("[Export] Encoding "+e.toUpperCase()+"...","phase"),s.setStatus("Encoding "+e.toUpperCase()+"..."),s.setPhase("Export "+e.toUpperCase(),0),e==="vdb"){const{definition:p,formulaParams:u,N:d,iters:g,power:b,gridMin:y,gridMax:v,deSamples:E,zSubSlices:f,weave:S,estimator:C,distanceMetric:j,surfaceThreshold:I}=a,R=C!==void 0||j!==void 0?{estimator:C??0,distanceMetric:j??0}:void 0,L=p.name||p.id||"unknown";s.log("=== VDB Export: "+L+" ===","phase"),s.log("Resolution: "+d+"³ | Iterations: "+g+" | Mode: solid | Z Sub-slices: "+f,"data");const G=bt(),h={log:s.log,setStatus:s.setStatus,setProgress:s.setProgress,setPhase:s.setPhase,tick:s.tick,onSlicePreview:s.onSlicePreview,memAlloc:s.memAlloc,memFree:s.memFree},c=await Dn(G,p,u,d,b,g,y,v,"solid",E,f,h,S,R,I,a.vdbColor);try{const B=G.getExtension("WEBGL_lose_context");B&&B.loseContext()}catch{}n=c.blob;const _=(p.name||p.id||"fractal").toLowerCase().replace(/\s+/g,"-"),F=new Date().toISOString().replace(/\D/g,"").slice(0,12),k=a.vdbColor?"-density-color":"-density";i=_+"-"+d+k+"-"+F+".vdb",s.log("VDB: "+c.voxelCount.toLocaleString()+" active voxels, "+c.leafCount+" leaf blocks"+(c.promoted.promotedLeaves?", "+c.promoted.promotedLeaves+" tiles promoted":"")+(c.skippedSlices>0?", "+c.skippedSlices+" empty slices skipped":""),"data")}else if(e==="glb"){const p=Ao(t,e);s.log("Estimated size: ~"+(p/(1024*1024)).toFixed(0)+" MB","mem"),n=Qn(t),i=o+".glb",s.setPhase("Export GLB",100)}else{const p=Ao(t,e);s.log("Estimated size: ~"+(p/(1024*1024)).toFixed(0)+" MB","mem"),n=await es(t,u=>{s.setPhase("Export STL",u),s.setStatus("Encoding STL... "+u+"%")}),i=o+".stl"}const l=performance.now(),m=(n.size/(1024*1024)).toFixed(2);return s.memAlloc("exportBlob",e.toUpperCase()+" Blob",parseFloat(m),s.MEM_COLORS.exportBlob),s.log("Export: "+m+" MB "+e.toUpperCase()+" ("+((l-r)/1e3).toFixed(1)+"s)","success"),s.setStatus(m+" MB "+e.toUpperCase()+" ready"),s.setPhase("Export complete",100),{blob:n,filename:i}}const ns={webgl:"#47a",coarseGrid:"#7af",sparseGrid:"#5a8",sdfGrid:"#7af",meshPos:"#f80",meshNrm:"#fa0",meshIdx:"#fc0",meshCol:"#f5a",exportBlob:"#5af"},ht="font-mono text-[13px] font-bold border-none rounded px-4 py-2 cursor-pointer transition-opacity disabled:bg-surface-header disabled:text-fg-faint disabled:cursor-default",ss=()=>{const e=q(),t=q(f=>f.isRunning),o=q(f=>f.exportFormat),a=q(f=>f.lastMesh),s=q(f=>f.lastBlob),r=q(f=>f.lastFilename),n=q(f=>f.loadedDefinition),i=q(f=>f.selectedFormulaId),l=q(f=>f.customFilename),m=q(f=>f.vdbColor),p=!!(n||Be.get(i)),u=o==="vdb";function d(){const f=q.getState(),S=f.loadedDefinition||Be.get(f.selectedFormulaId),C=f.bboxSize.map(c=>c/2),j=[f.bboxCenter[0]-C[0],f.bboxCenter[1]-C[1],f.bboxCenter[2]-C[2]],I=[f.bboxCenter[0]+C[0],f.bboxCenter[1]+C[1],f.bboxCenter[2]+C[2]];let R,L;f.cavityFill==="escape"?(R="escape",L=1):(R="dilate",L=parseInt(f.cavityFill)||0);const G=Wt(f),h=f.qualitySettings;return{N:f.resolution,iters:f.iters,smoothPasses:f.smoothPasses,useNewton:f.newton,newtonSteps:f.newtonSteps,smoothLambda:f.smoothLambda,definition:S,formulaParams:f.formulaParams,power:f.formulaParams.paramA||8,deType:f.deType,deSamples:f.deSamples,zSubSlices:f.zSubSlices,minFeatureSel:f.minFeature,closingRadius:f.closingRadius,colorSamples:f.colorSamples,colorJitterMul:f.colorJitter,cavityFillMode:R,cavityFillLevel:L,gridMin:j,gridMax:I,boundsRange:I[0]-j[0],weave:G,estimator:h.estimator,distanceMetric:h.distanceMetric,surfaceThreshold:h.surfaceThreshold}}function g(){return{setStatus:f=>q.getState().setStatus(f),setProgress:f=>q.getState().setProgress(f),setPhase:(f,S)=>q.getState().setPhase(f,S),log:(f,S)=>q.getState().addLog(f,S),memAlloc:(f,S,C,j)=>q.getState().memAlloc(f,S,C,j),memFree:f=>q.getState().memFree(f),tick:async()=>{if(await new Promise(f=>setTimeout(f,0)),q.getState().isCancelled)throw new Error("Cancelled")},checkCancel:()=>{if(q.getState().isCancelled)throw new Error("Cancelled")},onSlicePreview:(f,S,C)=>{Aa(f,S,C)},MEM_COLORS:ns}}const b=async()=>{const f=q.getState();f.setMesh(null,""),f.setExportBlob(null,""),f.setRunning(!0),f.setCancelled(!1),f.setProgress(0),f.setPhase("",0),f.clearMemory(),bo(),So();try{const S=await os(d(),g()),C=q.getState();C.setMesh(S.mesh,S.baseName),C.setTimings(S.timings,S.smoothingSkipped??!1,S.useNarrowBand),S.gl&&C.setGL(S.gl)}catch(S){const C=S;C.message!=="Cancelled"?(q.getState().addLog("ERROR: "+C.message,"error"),q.getState().setStatus("Error: "+C.message)):(q.getState().addLog("Cancelled","warn"),q.getState().setStatus("Cancelled"))}finally{q.getState().setRunning(!1)}},y=()=>{ln(),un(),q.getState().setCancelled(!0)},v=async()=>{const f=q.getState();f.setRunning(!0),f.setCancelled(!1),bo(),So();try{const S=d(),C=await as(f.exportFormat,f.lastMesh,f.lastBaseName,{definition:S.definition,formulaParams:S.formulaParams,N:S.N,iters:S.iters,power:S.power,gridMin:S.gridMin,gridMax:S.gridMax,deSamples:S.deSamples,zSubSlices:S.zSubSlices,weave:S.weave,estimator:S.estimator,distanceMetric:S.distanceMetric,surfaceThreshold:S.surfaceThreshold,vdbColor:f.vdbColor},g()),j=q.getState().customFilename.trim(),I=j?j.replace(/\.[^.]+$/,"")+"."+C.filename.split(".").pop():C.filename;q.getState().setExportBlob(C.blob,I)}catch(S){const C=S;C.message!=="Cancelled"&&(q.getState().addLog("Export error: "+C.message,"error"),q.getState().setStatus("Export error: "+C.message))}finally{q.getState().setRunning(!1)}},E=()=>{s&&r&&ts(s,r)};return x.jsxs("div",{className:"font-mono flex flex-col gap-2 mt-1",children:[x.jsx(Me,{label:"Format",value:o,options:[{label:"GLB (Binary glTF)",value:"glb"},{label:"STL (Binary)",value:"stl"},{label:"VDB (OpenVDB)",value:"vdb"}],onChange:e.setExportFormat,fullWidth:!0}),x.jsxs("div",{className:"flex items-center gap-2",children:[x.jsx("span",{className:"text-[10px] text-fg-dim uppercase tracking-wide shrink-0",children:"Filename"}),x.jsx("input",{type:"text",value:l,onChange:f=>e.setCustomFilename(f.target.value),placeholder:((n==null?void 0:n.name)||i||"fractal").toLowerCase().replace(/\s+/g,"-"),className:"flex-1 h-[26px] bg-surface-header border border-line/20 rounded px-2 text-[11px] text-fg-secondary font-mono placeholder:text-fg-faint"}),x.jsxs("span",{className:"text-[10px] text-fg-faint",children:[".",o]})]}),u&&x.jsx("div",{className:"text-[11px] text-info bg-info/20 px-2 py-1 rounded",children:"VDB exports directly — no Generate needed"}),u&&x.jsxs("label",{className:"flex items-center gap-2 text-[11px] text-fg-tertiary cursor-pointer select-none",children:[x.jsx("input",{type:"checkbox",checked:m,onChange:f=>e.setVdbColor(f.target.checked),className:"accent-amber-500"}),"Include color grids (slower)"]}),x.jsxs("div",{className:"flex gap-2 flex-wrap",children:[!u&&x.jsxs("button",{disabled:t||!p,onClick:b,className:`${ht} bg-ok-strong text-fg hover:bg-ok-strong`,children:[x.jsx("span",{className:"bg-line/15 rounded px-1 mr-1 text-[10px]",children:"1"}),"Generate"]}),t&&x.jsx("button",{onClick:y,className:`${ht} bg-danger-strong text-fg hover:bg-danger-strong`,children:"Cancel"}),x.jsxs("button",{disabled:t||!a&&!u,onClick:v,className:`${ht} bg-warn-strong text-fg hover:bg-warn-strong`,children:[x.jsx("span",{className:"bg-line/15 rounded px-1 mr-1 text-[10px]",children:u?"1":"2"}),"Export"]}),x.jsxs("button",{disabled:!s,onClick:E,className:`${ht} bg-info text-fg hover:bg-info`,children:[x.jsx("span",{className:"bg-line/15 rounded px-1 mr-1 text-[10px]",children:u?"2":"3"}),"Download",r?` (${r})`:""]})]})]})};function oa(e,t){return[e[0]-t[0],e[1]-t[1],e[2]-t[2]]}function yt(e,t){return[e[0]+t[0],e[1]+t[1],e[2]+t[2]]}function Xt(e,t){return e[0]*t[0]+e[1]*t[1]+e[2]*t[2]}function St(e,t){return[e[0]*t,e[1]*t,e[2]*t]}function rs(e,t){return[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]]}function so(e,t){const o=Math.cos(e),a=Math.sin(e),s=Math.cos(t),r=Math.sin(t),n=[o,0,-a],i=[-s*a,-r,-s*o],l=rs(n,i);return{pos:oa([0,0,0],St(i,10)),fwd:i,right:n,up:l}}function Ro(e,t,o,a,s,r,n){const i=so(t,o),l=n||[0,0,0],m=yt(i.pos,l),p=oa(e,m),u=Xt(p,i.right),d=Xt(p,i.up),g=r/a;return[s*.5+u*g,r*.5-d*g,0]}function jt(e,t,o,a,s,r){const n=r/s,i=so(o,a),l=e/n,m=-t/n;return yt(St(i.right,l),St(i.up,m))}const mt=Math.PI*.5,Fo=[{angle:0,pitch:0,label:"Front (-Z)"},{angle:Math.PI,pitch:0,label:"Back (+Z)"},{angle:mt,pitch:0,label:"Right (+X)"},{angle:-mt,pitch:0,label:"Left (-X)"},{angle:0,pitch:mt,label:"Top (+Y)"},{angle:0,pitch:-mt,label:"Bottom (-Y)"}],Po=15*Math.PI/180;function qt(e){return e=e%(2*Math.PI),e>Math.PI&&(e-=2*Math.PI),e<-Math.PI&&(e+=2*Math.PI),e}function Gt(e,t,o){const a=qt(e);let s=null,r=1/0;for(let n=0;n<Fo.length;n++){const i=Fo[n];let l,m;Math.abs(i.pitch)>1?(l=0,m=Math.abs(t-i.pitch)):(l=Math.abs(qt(a-i.angle)),m=Math.abs(t-i.pitch));const p=Math.sqrt(l*l+m*m);p<o&&p<r&&(r=p,s={angle:Math.abs(i.pitch)>1?a:i.angle,pitch:i.pitch,label:i.label})}return s}function is(){return{positions:null,indices:null,normals:null,vertexCount:0,faceCount:0,rotX:-.4,rotY:.6,zoom:1,cx:0,cy:0,cz:0,scale:1,dragging:!1,lastMX:0,lastMY:0}}function Lo(e,t,o,a,s,r){e.positions=t,e.indices=o,e.vertexCount=a,e.faceCount=s;let n=1/0,i=1/0,l=1/0,m=-1/0,p=-1/0,u=-1/0;for(let d=0;d<a;d++){const g=t[d*3],b=t[d*3+1],y=t[d*3+2];g<n&&(n=g),b<i&&(i=b),y<l&&(l=y),g>m&&(m=g),b>p&&(p=b),y>u&&(u=y)}e.cx=(n+m)/2,e.cy=(i+p)/2,e.cz=(l+u)/2,e.scale=r/(Math.max(m-n,p-i,u-l)*1.15)}function pt(e,t,o,a){if(t.fillStyle="#111",t.fillRect(0,0,o,a),!e.positions||!e.indices||e.vertexCount===0)return;const s=Math.cos(e.rotX),r=Math.sin(e.rotX),n=Math.cos(e.rotY),i=Math.sin(e.rotY),l=e.scale*e.zoom,m=e.positions,p=e.cx,u=e.cy,d=e.cz;function g(E){const f=m[E*3]-p,S=m[E*3+1]-u,C=m[E*3+2]-d,j=f*n-C*i,I=f*i+C*n,R=S*s-I*r;return[j*l+o/2,a/2-R*l]}const b=15e4,y=e.faceCount>b?Math.ceil(e.faceCount/b):1;let v=0;t.strokeStyle="rgba(42,170,85,0.12)",t.lineWidth=.5,t.beginPath();for(let E=0;E<e.faceCount&&v<b;E+=y){const f=g(e.indices[E*3]),S=g(e.indices[E*3+1]),C=g(e.indices[E*3+2]);t.moveTo(f[0],f[1]),t.lineTo(S[0],S[1]),t.lineTo(C[0],C[1]),t.lineTo(f[0],f[1]),v++}t.stroke(),t.fillStyle="#888",t.font="11px monospace",t.fillText(e.vertexCount.toLocaleString()+" verts, "+e.faceCount.toLocaleString()+" faces",4,a-4),t.fillStyle="#555",t.fillText("drag to rotate, scroll to zoom",4,14)}function Do(e,t,o){const a=e.createShader(t);if(e.shaderSource(a,o),e.compileShader(a),!e.getShaderParameter(a,e.COMPILE_STATUS)){const s=e.getShaderInfoLog(a)||"";throw e.deleteShader(a),new Error("Shader compile: "+s)}return a}function ls(e,t,o){const a=e.createProgram();if(e.attachShader(a,Do(e,e.VERTEX_SHADER,t)),e.attachShader(a,Do(e,e.FRAGMENT_SHADER,o)),e.linkProgram(a),!e.getProgramParameter(a,e.LINK_STATUS)){const s=e.getProgramInfoLog(a)||"";throw e.deleteProgram(a),new Error("Program link: "+s)}return a}function cs(e,t,o){var s,r,n,i,l,m,p,u,d,g,b,y,v,E,f,S,C,j,I,R,L,G,h,c,_,F,k,B,T,N;const a=o||{};t.uParamA&&e.uniform1f(t.uParamA,a.paramA??8),t.uParamB&&e.uniform1f(t.uParamB,a.paramB??0),t.uParamC&&e.uniform1f(t.uParamC,a.paramC??0),t.uParamD&&e.uniform1f(t.uParamD,a.paramD??0),t.uParamE&&e.uniform1f(t.uParamE,a.paramE??0),t.uParamF&&e.uniform1f(t.uParamF,a.paramF??0),t.uVec2A&&e.uniform2f(t.uVec2A,((s=a.vec2A)==null?void 0:s.x)??0,((r=a.vec2A)==null?void 0:r.y)??0),t.uVec2B&&e.uniform2f(t.uVec2B,((n=a.vec2B)==null?void 0:n.x)??0,((i=a.vec2B)==null?void 0:i.y)??0),t.uVec2C&&e.uniform2f(t.uVec2C,((l=a.vec2C)==null?void 0:l.x)??0,((m=a.vec2C)==null?void 0:m.y)??0),t.uVec3A&&e.uniform3f(t.uVec3A,((p=a.vec3A)==null?void 0:p.x)??0,((u=a.vec3A)==null?void 0:u.y)??0,((d=a.vec3A)==null?void 0:d.z)??0),t.uVec3B&&e.uniform3f(t.uVec3B,((g=a.vec3B)==null?void 0:g.x)??0,((b=a.vec3B)==null?void 0:b.y)??0,((y=a.vec3B)==null?void 0:y.z)??0),t.uVec3C&&e.uniform3f(t.uVec3C,((v=a.vec3C)==null?void 0:v.x)??0,((E=a.vec3C)==null?void 0:E.y)??0,((f=a.vec3C)==null?void 0:f.z)??0),t.uVec4A&&e.uniform4f(t.uVec4A,((S=a.vec4A)==null?void 0:S.x)??0,((C=a.vec4A)==null?void 0:C.y)??0,((j=a.vec4A)==null?void 0:j.z)??0,((I=a.vec4A)==null?void 0:I.w)??0),t.uVec4B&&e.uniform4f(t.uVec4B,((R=a.vec4B)==null?void 0:R.x)??0,((L=a.vec4B)==null?void 0:L.y)??0,((G=a.vec4B)==null?void 0:G.z)??0,((h=a.vec4B)==null?void 0:h.w)??0),t.uVec4C&&e.uniform4f(t.uVec4C,((c=a.vec4C)==null?void 0:c.x)??0,((_=a.vec4C)==null?void 0:_.y)??0,((F=a.vec4C)==null?void 0:F.z)??0,((k=a.vec4C)==null?void 0:k.w)??0),t.uJulia&&e.uniform3f(t.uJulia,((B=a.julia)==null?void 0:B.x)??0,((T=a.julia)==null?void 0:T.y)??0,((N=a.julia)==null?void 0:N.z)??0),t.uJuliaMode&&e.uniform1f(t.uJuliaMode,a.juliaMode??0),t.uEscapeThresh&&e.uniform1f(t.uEscapeThresh,a.escapeThresh??4),t.uDeBailout&&e.uniform1f(t.uDeBailout,a.deBailout??100),t.uDistanceMetric&&e.uniform1f(t.uDistanceMetric,a.distanceMetric??0)}const xe=512,$e=Math.PI*.5;function us(){const e=q(h=>h.isRunning),t=q(h=>h.lastMesh),o=q(h=>h.loadedDefinition),a=q(h=>h.bboxCenter),s=q(h=>h.bboxSize),r=q(h=>h.formulaParams),n=q(h=>h.weaveState),i=q(h=>h.iters),l=q(h=>h.qualitySettings),m=q(h=>h.clipOutsideBounds),p=de.useRef(null),u=de.useRef(null),d=de.useRef(null),g=de.useRef(null),b=de.useRef({gl:null,prog:null,loc:{},defId:null,rawAngle:.6,rawPitch:.3,camAngle:.6,camPitch:.3,camDist:3.5,camTarget:[0,0,0],dragging:!1,dragMode:null,hover:null,lastX:0,lastY:0,shiftHeld:!1,snapped:!1,snapTarget:null,snapAnimId:0,rafId:0}),y=de.useRef(is()),v=t?"mesh":e?"slice":"fractal",E=de.useCallback(()=>{const h=b.current,c=q.getState(),_=c.loadedDefinition;if(!h.gl||!_)return;const F=h.gl,k=c.qualitySettings,T=Zt(_)==="ifs"&&k.estimator>=1.5&&k.estimator<2.5?1:k.estimator,N=_.id+":e"+(T??0);if(h.defId===N&&h.prog)return;h.prog&&(F.deleteProgram(h.prog),h.prog=null);try{const M=za({definition:_,deType:"auto",estimator:T});console.log("[Preview] Compiling shader for",_.id,"| estimator:",T,"| length:",M.length),h.prog=ls(F,tt,M),console.log("[Preview] Shader compiled OK for",_.id)}catch(M){console.warn("Preview shader compile failed for",_.id+":",M.message),h.prog=null,h.defId=null;return}F.useProgram(h.prog),F.bindVertexArray(F.createVertexArray()),h.loc={};const D=["uPower","uIters","uResolution","uCamPos","uCamTarget","uCamRight","uFov","uFudgeFactor","uDetail","uPixelThreshold","uClipBounds","uBoundsMin","uBoundsMax",...Ze];for(const M of D)h.loc[M]=F.getUniformLocation(h.prog,M);h.defId=N},[]),f=de.useCallback(()=>{const h=u.current;if(!h)return;const c=h.getContext("2d"),_=h.width,F=h.height;c.clearRect(0,0,_,F);const k=b.current,B=q.getState(),[T,N,D]=B.bboxCenter,[M,z,w]=B.bboxSize,O=M*.5,A=z*.5,P=w*.5,$=W=>Ro(W,k.camAngle,k.camPitch,k.camDist,xe,xe,k.camTarget),X=[];for(let W=0;W<2;W++)for(let Y=0;Y<2;Y++)for(let oe=0;oe<2;oe++)X.push([T+(W?O:-O),N+(Y?A:-A),D+(oe?P:-P)]);const H=X.map($),V=[{color:"#f554",edges:[[0,4],[1,5],[2,6],[3,7]]},{color:"#5f54",edges:[[0,2],[1,3],[4,6],[5,7]]},{color:"#55f4",edges:[[0,1],[2,3],[4,5],[6,7]]}];for(const W of V){c.strokeStyle=W.color,c.lineWidth=1,c.setLineDash([4,3]),c.beginPath();for(const[Y,oe]of W.edges)c.moveTo(H[Y][0],H[Y][1]),c.lineTo(H[oe][0],H[oe][1]);c.stroke()}c.setLineDash([]);const U={"sizeX+":[T+O,N,D],"sizeX-":[T-O,N,D],"sizeY+":[T,N+A,D],"sizeY-":[T,N-A,D],"sizeZ+":[T,N,D+P],"sizeZ-":[T,N,D-P]},K={"sizeX+":"#f55","sizeX-":"#f55","sizeY+":"#5f5","sizeY-":"#5f5","sizeZ+":"#55f","sizeZ-":"#55f"},J=Object.keys(U);for(const W of J){const Y=$(U[W]),oe=k.hover===W?7:5;c.fillStyle=K[W],c.beginPath(),c.moveTo(Y[0],Y[1]-oe),c.lineTo(Y[0]+oe,Y[1]),c.lineTo(Y[0],Y[1]+oe),c.lineTo(Y[0]-oe,Y[1]),c.closePath(),c.fill(),k.hover===W&&(c.strokeStyle="#fff",c.lineWidth=1,c.stroke())}const ae=[T,N,D],ee=$(ae),te=k.camDist*.12,re=["#f55","#5f5","#55f"],ie=[[1,0,0],[0,1,0],[0,0,1]],le=["X","Y","Z"];for(let W=0;W<3;W++){const Y=yt(ae,St(ie[W],te)),oe=$(Y),ce=oe[0]-ee[0],se=oe[1]-ee[1],Z=Math.sqrt(ce*ce+se*se);if(Z<2)continue;const ne=k.hover==="center";c.strokeStyle=re[W],c.lineWidth=ne?3:2,c.beginPath(),c.moveTo(ee[0],ee[1]),c.lineTo(oe[0],oe[1]),c.stroke();const fe=ce/Z,pe=se/Z;c.fillStyle=re[W],c.beginPath(),c.moveTo(oe[0],oe[1]),c.lineTo(oe[0]-fe*6+pe*3,oe[1]-pe*6-fe*3),c.lineTo(oe[0]-fe*6-pe*3,oe[1]-pe*6+fe*3),c.closePath(),c.fill(),c.font="bold 9px monospace",c.fillStyle=re[W],c.fillText(le[W],oe[0]+fe*6-3,oe[1]+pe*6+3)}const ve=k.hover==="center"?5:3;if(c.fillStyle=k.hover==="center"?"#fc0":"#fa0",c.beginPath(),c.arc(ee[0],ee[1],ve,0,Math.PI*2),c.fill(),k.hover==="center"&&(c.strokeStyle="#fff",c.lineWidth=1,c.stroke()),k.snapTarget){const W=Gt(k.snapTarget.angle,k.snapTarget.pitch,.1);W&&(c.font="bold 11px monospace",c.fillStyle="#fa0",c.textAlign="right",c.fillText(W.label,_-6,14),c.textAlign="left")}else if(k.shiftHeld){const W=Gt(k.camAngle,k.camPitch,Po);W&&(c.font="10px monospace",c.fillStyle="#888",c.textAlign="right",c.fillText("snap: "+W.label,_-6,14),c.textAlign="left")}},[]),S=de.useCallback(()=>{const h=b.current;if(!h.gl||!h.prog){console.log("[Preview] Render skipped: gl=",!!h.gl,"prog=",!!h.prog);return}const c=h.gl,_=c.canvas;c.viewport(0,0,_.width,_.height),c.useProgram(h.prog);const F=so(h.camAngle,h.camPitch),k=h.camTarget;c.uniform2f(h.loc.uResolution,_.width,_.height),c.uniform3f(h.loc.uCamPos,F.pos[0]+k[0],F.pos[1]+k[1],F.pos[2]+k[2]),c.uniform3f(h.loc.uCamTarget,k[0],k[1],k[2]),c.uniform3f(h.loc.uCamRight,F.right[0],F.right[1],F.right[2]),c.uniform1f(h.loc.uFov,h.camDist);const B=q.getState(),T=B.formulaParams;c.uniform1f(h.loc.uPower,T.paramA??8),c.uniform1i(h.loc.uIters,B.iters),cs(c,h.loc,T);{const D=Wt(B);h.loc.uWeaveEnabled&&c.uniform1f(h.loc.uWeaveEnabled,(D==null?void 0:D.weaveEnabled)===!1?0:1);const M=z=>z.charAt(0).toUpperCase()+z.slice(1);for(const[z,w]of Object.entries(D??{})){if(z==="weaveEnabled")continue;const O=h.loc["u"+M(z)];O&&(/^ws\d+Vec2/.test(z)?c.uniform2f(O,(w==null?void 0:w.x)??0,(w==null?void 0:w.y)??0):/^ws\d+Vec3/.test(z)?c.uniform3f(O,(w==null?void 0:w.x)??0,(w==null?void 0:w.y)??0,(w==null?void 0:w.z)??0):/^ws\d+Vec4/.test(z)?c.uniform4f(O,(w==null?void 0:w.x)??0,(w==null?void 0:w.y)??0,(w==null?void 0:w.z)??0,(w==null?void 0:w.w)??0):c.uniform1f(O,typeof w=="number"?w:w?1:0))}}const N=B.qualitySettings;if(h.loc.uFudgeFactor&&c.uniform1f(h.loc.uFudgeFactor,(N.fudgeFactor??1)*.75),h.loc.uDetail&&c.uniform1f(h.loc.uDetail,N.detail??1),h.loc.uPixelThreshold&&c.uniform1f(h.loc.uPixelThreshold,N.pixelThreshold??.5),h.loc.uDistanceMetric&&c.uniform1f(h.loc.uDistanceMetric,N.distanceMetric??0),h.loc.uClipBounds&&c.uniform1f(h.loc.uClipBounds,B.clipOutsideBounds?1:0),h.loc.uBoundsMin){const D=B.bboxSize.map(M=>M/2);c.uniform3f(h.loc.uBoundsMin,B.bboxCenter[0]-D[0],B.bboxCenter[1]-D[1],B.bboxCenter[2]-D[2]),c.uniform3f(h.loc.uBoundsMax,B.bboxCenter[0]+D[0],B.bboxCenter[1]+D[1],B.bboxCenter[2]+D[2])}c.drawArrays(c.TRIANGLE_STRIP,0,4),f()},[f]),C=de.useCallback(()=>{const h=b.current;h.rafId||(h.rafId=requestAnimationFrame(()=>{h.rafId=0;const c=q.getState();(c.lastMesh?"mesh":c.isRunning?"slice":"fractal")==="fractal"&&(E(),S())}))},[E,S]),j=de.useCallback((h,c)=>{const _=b.current,F=q.getState(),[k,B,T]=F.bboxCenter,[N,D,M]=F.bboxSize,z=N*.5,w=D*.5,O=M*.5,A=H=>Ro(H,_.camAngle,_.camPitch,_.camDist,xe,xe,_.camTarget),P=8,$=A([k,B,T]);if(Math.abs(h-$[0])<P&&Math.abs(c-$[1])<P)return"center";const X=[["sizeX+",[k+z,B,T]],["sizeX-",[k-z,B,T]],["sizeY+",[k,B+w,T]],["sizeY-",[k,B-w,T]],["sizeZ+",[k,B,T+O]],["sizeZ-",[k,B,T-O]]];for(const[H,V]of X){const U=A(V);if(Math.abs(h-U[0])<P&&Math.abs(c-U[1])<P)return H}return null},[]),I=de.useCallback(()=>{const h=b.current;if(h.shiftHeld){const c=Gt(h.rawAngle,h.rawPitch,Po);if(c){if(h.snapped=!0,h.snapTarget=c,!h.snapAnimId){const _=()=>{if(h.snapAnimId=0,!h.snapTarget)return;const F=qt(h.snapTarget.angle-h.camAngle),k=h.snapTarget.pitch-h.camPitch;if(Math.sqrt(F*F+k*k)<.002){h.camAngle=h.snapTarget.angle,h.camPitch=h.snapTarget.pitch,C(),h.snapped&&(h.snapAnimId=requestAnimationFrame(_));return}h.camAngle+=F*.2,h.camPitch+=k*.2,C(),h.snapAnimId=requestAnimationFrame(_)};h.snapAnimId=requestAnimationFrame(_)}return}}h.snapped=!1,h.snapTarget=null,h.snapAnimId&&(cancelAnimationFrame(h.snapAnimId),h.snapAnimId=0),h.camAngle=h.rawAngle,h.camPitch=h.rawPitch},[C]);de.useEffect(()=>{const h=p.current;if(!h)return;const c=b.current;return c.gl=h.getContext("webgl2",{antialias:!1,preserveDrawingBuffer:!0}),c.gl||console.warn("Preview: WebGL2 not available"),()=>{c.prog&&c.gl&&c.gl.deleteProgram(c.prog),c.prog=null,c.defId=null}},[]),de.useEffect(()=>{const h=d.current;if(!h)return;const c=h.getContext("2d");if(c)return Ta((_,F,k)=>{const B=document.createElement("canvas");B.width=F,B.height=k,B.getContext("2d").putImageData(_,0,0),c.clearRect(0,0,xe,xe),c.imageSmoothingEnabled=!1,c.drawImage(B,0,0,xe,xe)}),()=>{Ma()}},[]),de.useEffect(()=>{var _;if(v!=="fractal")return;const h=b.current,c=(o==null?void 0:o.id)??"";o&&!((_=h.defId)!=null&&_.startsWith(c))&&(h.defId=null),C()},[o,v,C]),de.useEffect(()=>{v==="fractal"&&C()},[r,n,i,a,s,m,l,v,C]),de.useEffect(()=>{if(!t)return;const h=g.current;if(!h)return;const c=h.getContext("2d");if(!c)return;const _=y.current;Lo(_,t.positions,t.indices,t.vertexCount,t.faceCount,h.width),pt(_,c,h.width,h.height)},[t]),de.useEffect(()=>{const h=u.current;if(!h)return;const c=b.current,_=M=>{const z=h.getBoundingClientRect(),w=M.clientX-z.left,O=M.clientY-z.top;if(c.lastX=M.clientX,c.lastY=M.clientY,M.button===1||M.button===2){c.dragMode="pan",c.dragging=!0,h.style.cursor="all-scroll",M.preventDefault();return}const A=j(w,O);c.dragMode=A||"orbit",c.dragging=!0,h.style.cursor=c.dragMode==="orbit"?"grabbing":"ew-resize",M.preventDefault()},F=M=>{M.preventDefault()},k=M=>{if(!c.dragging){const O=h.getBoundingClientRect(),A=M.clientX-O.left,P=M.clientY-O.top,$=c.hover;c.hover=j(A,P),h.style.cursor=c.hover?c.hover==="center"?"move":"ew-resize":"grab",c.hover!==$&&C();return}const z=M.clientX-c.lastX,w=M.clientY-c.lastY;if(c.lastX=M.clientX,c.lastY=M.clientY,c.dragMode==="pan"){const O=jt(-z,-w,c.camAngle,c.camPitch,c.camDist,xe);c.camTarget=yt(c.camTarget,O),C()}else if(c.dragMode==="orbit")c.rawAngle+=z*.008,c.rawPitch=Math.max(-$e,Math.min($e,c.rawPitch+w*.008)),I(),C();else if(c.dragMode==="center"){const O=jt(z,w,c.camAngle,c.camPitch,c.camDist,xe),A=q.getState(),[P,$,X]=A.bboxCenter;A.setBboxCenter([P+O[0],$+O[1],X+O[2]]),C()}else if(c.dragMode){const O=c.dragMode.charAt(4),A=c.dragMode.charAt(5)==="+"?1:-1,P=O==="X"?[1,0,0]:O==="Y"?[0,1,0]:[0,0,1],$=jt(z,w,c.camAngle,c.camPitch,c.camDist,xe),X=Xt($,P)*A,H=O==="X"?0:O==="Y"?1:2,V=q.getState(),U=[...V.bboxSize],K=[...V.bboxCenter],J=Math.max(.1,U[H]+X*2),ae=J-U[H];V.bboxLock?V.setBboxSize([J,J,J]):(U[H]=J,K[H]+=ae*.5*A,V.setBboxSize(U),V.setBboxCenter(K)),C()}},B=()=>{c.dragging=!1,c.dragMode=null,h.style.cursor=c.hover?c.hover==="center"?"move":"ew-resize":"grab"},T=M=>{M.preventDefault(),c.camDist=Math.max(.5,Math.min(20,c.camDist*(1+M.deltaY*.001))),C()},N=M=>{M.key==="Shift"&&!c.shiftHeld&&(c.shiftHeld=!0,I(),C())},D=M=>{M.key==="Shift"&&(c.shiftHeld=!1,I(),C())};return h.addEventListener("mousedown",_),window.addEventListener("mousemove",k),window.addEventListener("mouseup",B),h.addEventListener("wheel",T,{passive:!1}),h.addEventListener("contextmenu",F),window.addEventListener("keydown",N),window.addEventListener("keyup",D),()=>{h.removeEventListener("mousedown",_),window.removeEventListener("mousemove",k),window.removeEventListener("mouseup",B),h.removeEventListener("wheel",T),h.removeEventListener("contextmenu",F),window.removeEventListener("keydown",N),window.removeEventListener("keyup",D)}},[j,I,C]),de.useEffect(()=>{const h=g.current;if(!h)return;const c=y.current;let _=null;const F=()=>{const M=h.getContext("2d");M&&pt(c,M,h.width,h.height)},k=M=>{c.dragging=!0,c.lastMX=M.clientX,c.lastMY=M.clientY,_=M.button===1||M.button===2?"pan":"orbit"},B=()=>{c.dragging=!1,_=null},T=M=>{if(!c.dragging||!c.positions)return;const z=M.clientX-c.lastMX,w=M.clientY-c.lastMY;if(c.lastMX=M.clientX,c.lastMY=M.clientY,_==="pan"){const O=1/(c.scale*c.zoom);c.cx-=z*O,c.cy+=w*O,F()}else c.rotY+=z*.01,c.rotX+=w*.01,c.rotX=Math.max(-$e,Math.min($e,c.rotX)),F()},N=M=>{M.preventDefault(),c.zoom*=M.deltaY>0?.9:1.1,c.zoom=Math.max(.1,Math.min(10,c.zoom)),c.positions&&F()},D=M=>{M.preventDefault()};return h.addEventListener("mousedown",k),window.addEventListener("mouseup",B),window.addEventListener("mousemove",T),h.addEventListener("wheel",N,{passive:!1}),h.addEventListener("contextmenu",D),()=>{h.removeEventListener("mousedown",k),window.removeEventListener("mouseup",B),window.removeEventListener("mousemove",T),h.removeEventListener("wheel",N),h.removeEventListener("contextmenu",D)}},[]);const R=de.useCallback((h,c,_)=>{const F=b.current;F.rawAngle=h,F.rawPitch=c,F.camAngle=h,F.camPitch=c,F.snapped=!1,F.snapTarget=null,F.snapAnimId&&(cancelAnimationFrame(F.snapAnimId),F.snapAnimId=0);const k=y.current;if(k.rotX=-c,k.rotY=h,k.positions){const B=g.current;if(B){const T=B.getContext("2d");T&&pt(k,T,B.width,B.height)}}C()},[C]),L=de.useCallback(()=>{const h=b.current;h.camTarget=[0,0,0];const c=y.current;if(c.positions){Lo(c,c.positions,c.indices,c.vertexCount,c.faceCount,xe);const _=g.current;if(_){const F=_.getContext("2d");F&&pt(c,F,_.width,_.height)}}C()},[C]),G=[{label:"F",title:"Front (-Z)",angle:0,pitch:0},{label:"B",title:"Back (+Z)",angle:Math.PI,pitch:0},{label:"L",title:"Left (-X)",angle:-$e,pitch:0},{label:"R",title:"Right (+X)",angle:$e,pitch:0},{label:"T",title:"Top (+Y)",angle:0,pitch:$e},{label:"D",title:"Bottom (-Y)",angle:0,pitch:-$e}];return x.jsxs("div",{className:"relative",style:{width:xe,height:xe},children:[x.jsx("canvas",{ref:p,width:xe,height:xe,className:"border border-line/10 rounded-sm",style:{imageRendering:"pixelated",display:v==="fractal"?"block":"none"}}),x.jsx("canvas",{ref:u,width:xe,height:xe,style:{position:"absolute",top:0,left:0,cursor:"grab",display:v==="fractal"?"block":"none"}}),x.jsx("canvas",{ref:d,width:xe,height:xe,className:"border border-line/10 rounded-sm",style:{imageRendering:"pixelated",display:v==="slice"?"block":"none"}}),x.jsx("canvas",{ref:g,width:xe,height:xe,className:"border border-line/10 rounded-sm",style:{cursor:"grab",display:v==="mesh"?"block":"none"}}),x.jsxs("div",{className:"absolute top-2 left-2 text-[10px] text-fg-dim uppercase tracking-wider pointer-events-none",children:[v==="fractal"&&"SDF Preview",v==="slice"&&"Sampling...",v==="mesh"&&"Mesh Preview"]}),v!=="slice"&&x.jsxs("div",{className:"absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-surface/70 backdrop-blur rounded px-1 py-0.5 pointer-events-auto",children:[G.map(h=>x.jsx("button",{title:h.title,onClick:()=>R(h.angle,h.pitch,h.label),className:"w-[22px] h-[20px] text-[10px] font-bold text-fg-muted hover:text-fg hover:bg-line/10 rounded transition-colors",children:h.label},h.label)),x.jsx("div",{className:"w-px h-3 bg-fg-ghost mx-0.5"}),x.jsx("button",{title:"Reset pan (re-center view)",onClick:L,className:"w-[22px] h-[20px] text-[10px] font-bold text-fg-muted hover:text-fg hover:bg-line/10 rounded transition-colors",children:"C"})]}),v==="fractal"&&x.jsxs("label",{className:"absolute top-2 right-2 flex items-center gap-1 bg-surface/70 backdrop-blur rounded px-1.5 py-0.5 cursor-pointer pointer-events-auto select-none",children:[x.jsx("input",{type:"checkbox",checked:m,onChange:h=>q.getState().setClipOutsideBounds(h.target.checked),className:"accent-amber-500 w-3 h-3"}),x.jsx("span",{className:"text-[9px] text-fg-muted",children:"Clip bounds"})]}),v!=="slice"&&x.jsx("div",{className:"absolute bottom-8 left-1/2 -translate-x-1/2 text-[9px] text-fg-faint pointer-events-none whitespace-nowrap",children:"LMB orbit · RMB pan · Scroll zoom · Shift snap"})]})}function fs(){const e=q(),t=q(s=>s.weaveState);if(!t)return null;const o=[1,2,3,4,5].filter(s=>t[`weaveInterval${s}`]!==void 0),a=(s,r)=>e.setWeaveState({...t,[s]:r});return x.jsxs("div",{className:"flex flex-col gap-1.5 border border-secondary/40 rounded px-2 py-1.5 bg-secondary/10 mt-1",children:[x.jsxs("div",{className:"text-[11px] text-secondary font-bold flex items-center justify-between",children:[x.jsx("span",{children:"Weave"}),x.jsxs("label",{className:"flex items-center gap-1 cursor-pointer",children:[x.jsx("input",{type:"checkbox",checked:t.weaveEnabled!==!1,onChange:s=>a("weaveEnabled",s.target.checked)}),x.jsx("span",{className:"text-[10px] text-secondary",children:"active"})]})]}),o.map(s=>x.jsxs("div",{className:"flex gap-3 text-[11px] text-fg-muted",children:[x.jsxs("label",{className:"flex items-center gap-1",children:["Layer ",s," every",x.jsx("input",{type:"number",min:1,max:32,step:1,value:Number(t[`weaveInterval${s}`]??2),onChange:r=>a(`weaveInterval${s}`,Math.max(1,parseInt(r.target.value)||1)),className:"w-12 bg-surface-header border border-line/20 rounded px-1 text-fg-secondary text-center"})]}),x.jsxs("label",{className:"flex items-center gap-1",children:["from",x.jsx("input",{type:"number",min:0,max:64,step:1,value:Number(t[`weaveStartIter${s}`]??0),onChange:r=>a(`weaveStartIter${s}`,Math.max(0,parseInt(r.target.value)||0)),className:"w-12 bg-surface-header border border-line/20 rounded px-1 text-fg-secondary text-center"})]})]},s))]})}function ds(){const e=Ce.useRef(null),t=Ce.useRef(null),o=Ce.useRef(0),a=Ce.useRef(!1),s=Ce.useCallback(()=>{a.current=!0,clearTimeout(o.current);const n=e.current,i=t.current;i.style.transition="none",i.style.transform="scale(1)",n.offsetHeight,n.style.transition="max-height 0.35s ease-out",n.style.maxHeight="200px"},[]),r=Ce.useCallback(()=>{a.current=!1;const n=e.current,i=t.current;i.style.transition="transform 0.3s ease-in",i.style.transform="scale(0) translateY(0)",i.style.transformOrigin="bottom center",o.current=window.setTimeout(()=>{a.current||(n.style.transition="none",n.style.maxHeight="0")},310)},[]);return x.jsxs("div",{className:"fixed bottom-5 right-5 z-50 inline-flex flex-col items-stretch",onMouseEnter:s,onMouseLeave:r,children:[x.jsx("div",{ref:e,className:"overflow-hidden",style:{maxHeight:0},children:x.jsx("img",{ref:t,src:"guy.png",alt:"",className:"pointer-events-none object-contain block w-full",style:{transform:"scale(0)",transformOrigin:"bottom center"}})}),x.jsx("a",{href:"https://ko-fi.com/gmtfractals",target:"_blank",rel:"noopener noreferrer",className:"inline-flex items-center justify-center gap-2 px-3 py-1 rounded bg-[#13C3FF] hover:bg-[#00b0f0] text-fg text-[11px] font-bold transition-colors",children:"Support on Ko-fi"}),x.jsx("a",{href:"https://www.paypal.com/ncp/payment/WHMZWATKN6GEY",target:"_blank",rel:"noopener noreferrer",className:"mt-1 inline-flex items-center justify-center gap-2 px-3 py-1 rounded bg-[#0070ba] hover:bg-[#005ea6] text-fg text-[11px] font-bold transition-colors",children:"Support via PayPal"})]})}function hs(){const e=q(o=>o.iters),t=q(o=>o.setIters);return x.jsxs("div",{className:"font-mono bg-surface-dock text-fg-secondary h-screen flex flex-col overflow-hidden",children:[x.jsx("h1",{className:"text-sm font-bold text-fg tracking-wide px-5 pt-4 pb-2 shrink-0",children:"GMT — Fractal Mesh Export"}),x.jsxs("div",{className:"flex gap-4 flex-1 min-h-0 px-5 pb-4",children:[x.jsxs("div",{className:"flex flex-col gap-2.5 w-[340px] shrink-0 overflow-y-auto pr-1",children:[x.jsx("div",{className:"bg-surface-section border border-line/10 rounded p-3",children:x.jsx(nt,{label:"Export",defaultOpen:!0,children:x.jsx(ss,{})})}),x.jsx("div",{className:"bg-surface-section border border-line/10 rounded p-3",children:x.jsx(La,{})}),x.jsx("div",{className:"bg-surface-section border border-line/10 rounded p-3",children:x.jsx(nt,{label:"Bounds",defaultOpen:!0,children:x.jsx(Bn,{})})})]}),x.jsxs("div",{className:"flex flex-col gap-2.5 flex-1 min-w-0 items-center",children:[x.jsx(us,{}),x.jsx(On,{})]}),x.jsxs("div",{className:"flex flex-col gap-2.5 w-[300px] shrink-0 overflow-y-auto pl-1",children:[x.jsx("div",{className:"bg-surface-section border border-line/10 rounded p-3",children:x.jsx(nt,{label:"Formula",defaultOpen:!0,children:x.jsxs("div",{className:"flex flex-col gap-2 mt-1",children:[x.jsx(Fa,{}),x.jsx(De,{label:"Iterations",value:e,onChange:t,min:2,max:64,step:1,variant:"full"})]})})}),x.jsx("div",{className:"bg-surface-section border border-line/10 rounded p-3",children:x.jsx(nt,{label:"Parameters",defaultOpen:!0,children:x.jsxs("div",{className:"flex flex-col gap-1 mt-1",children:[x.jsx(Pa,{}),x.jsx(fs,{})]})})})]})]}),x.jsx(ds,{})]})}function ms(){const e=de.useRef(!1);return de.useEffect(()=>{if(e.current)return;e.current=!0;try{const o=da("gmt-mesh-export-scene");if(o){ha("gmt-mesh-export-scene"),Io(o,"(from main app)");return}}catch(o){console.warn("[MeshExport] Auto-load from main app failed:",o)}const t=q.getState();if(!t.loadedDefinition){const o=Be.get(t.selectedFormulaId);o&&(t.setLoadedDefinition(o),t.setFormulaParams(ko(o)))}},[]),x.jsx(hs,{})}const aa=document.getElementById("root");if(!aa)throw new Error("Could not find root element to mount to");const ps=ma.createRoot(aa);ps.render(x.jsx(pa,{children:x.jsx(Ce.StrictMode,{children:x.jsx(ms,{})})}));
