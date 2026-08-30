import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";import{u as b}from"./useTranslation-BTmyPc74.js";import"./index-yBjzXJbu.js";import"./index-BlmOqGMO.js";import"./i18nInstance-CHFDjdcJ.js";function f({source:t,busy:o,open:n=!1,onUpdate:g,onToggle:i}){const{t:r}=b(),x=t.fetchedAt?new Intl.DateTimeFormat("he-IL",{day:"2-digit",month:"2-digit"}).format(new Date(t.fetchedAt)):"—";return e.jsxs("div",{className:`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${n?"border-primary bg-primary-tint/30":"border-line-soft"}`,children:[e.jsxs("button",{type:"button",onClick:()=>i==null?void 0:i(t.id),className:"group flex grow items-center gap-2 text-start",children:[e.jsx("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0,className:`shrink-0 text-faint transition-transform group-hover:text-primary ${n?"-rotate-90":""} rtl:rotate-180 ${n?"rtl:rotate-90":""}`,children:e.jsx("path",{d:"m9 6 6 6-6 6"})}),e.jsxs("span",{children:[e.jsx("span",{className:"block text-[13px] font-semibold group-hover:text-primary-strong",children:t.label}),e.jsxs("span",{className:"block text-[11px] text-faint",children:[t.rows.toLocaleString("he-IL")," ",r("admin.sources.rows")," · ",t.files," ",r("admin.sources.files")," · ",x]})]})]}),t.updatable?e.jsx("button",{type:"button",disabled:o,onClick:()=>g(t.id),className:"rounded-md bg-primary-tint px-3 py-1.5 text-[13px] font-semibold text-primary-strong disabled:opacity-50",children:r(o?"admin.sources.running":"admin.sources.update")}):e.jsx("span",{className:"text-[11.5px] text-faint",children:r("admin.sources.fixed")})]})}f.__docgenInfo={description:"",methods:[],displayName:"SourceRow",props:{source:{required:!0,tsType:{name:"SourceInfo"},description:""},busy:{required:!0,tsType:{name:"boolean"},description:""},open:{required:!1,tsType:{name:"boolean"},description:"",defaultValue:{value:"false",computed:!1}},onUpdate:{required:!0,tsType:{name:"signature",type:"function",raw:"(id: string) => void",signature:{arguments:[{type:{name:"string"},name:"id"}],return:{name:"void"}}},description:""},onToggle:{required:!1,tsType:{name:"signature",type:"function",raw:"(id: string) => void",signature:{arguments:[{type:{name:"string"},name:"id"}],return:{name:"void"}}},description:""}}};const k={component:f,title:"Admin/SourceRow",args:{onUpdate:()=>{}}},a={args:{source:{id:"deals",label:"עסקאות (nadlan.gov.il)",rows:2987,files:4,fetchedAt:"2026-08-29T15:00:00Z",updatable:!0},busy:!1}},s={args:{source:{id:"settlements",label:"יישובים (data.gov.il)",rows:1310,files:1,fetchedAt:"2026-08-29T15:00:00Z",updatable:!0},busy:!0}};var d,l,p;a.parameters={...a.parameters,docs:{...(d=a.parameters)==null?void 0:d.docs,source:{originalSource:`{
  args: {
    source: {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: 2987,
      files: 4,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true
    },
    busy: false
  }
}`,...(p=(l=a.parameters)==null?void 0:l.docs)==null?void 0:p.source}}};var u,c,m;s.parameters={...s.parameters,docs:{...(u=s.parameters)==null?void 0:u.docs,source:{originalSource:`{
  args: {
    source: {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: 1310,
      files: 1,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true
    },
    busy: true
  }
}`,...(m=(c=s.parameters)==null?void 0:c.docs)==null?void 0:m.source}}};const N=["Deals","Updating"];export{a as Deals,s as Updating,N as __namedExportsOrder,k as default};
