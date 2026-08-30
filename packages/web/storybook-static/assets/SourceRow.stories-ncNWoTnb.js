import{j as t}from"./jsx-runtime-Cf8x2fCZ.js";import{u as g}from"./useTranslation-BTmyPc74.js";import"./index-yBjzXJbu.js";import"./index-BlmOqGMO.js";import"./i18nInstance-CHFDjdcJ.js";function p({source:e,busy:a,onUpdate:u}){const{t:s}=g(),f=e.fetchedAt?new Intl.DateTimeFormat("he-IL",{day:"2-digit",month:"2-digit"}).format(new Date(e.fetchedAt)):"—";return t.jsxs("div",{className:"flex items-center gap-3 rounded-lg border border-line-soft px-3 py-2.5",children:[t.jsxs("div",{className:"grow",children:[t.jsx("div",{className:"text-[13px] font-semibold",children:e.label}),t.jsxs("div",{className:"text-[11px] text-faint",children:[e.rows.toLocaleString("he-IL")," ",s("admin.sources.rows")," · ",e.files," ",s("admin.sources.files")," · ",f]})]}),t.jsx("button",{type:"button",disabled:a,onClick:()=>u(e.id),className:"rounded-md bg-primary-tint px-3 py-1.5 text-[13px] font-semibold text-primary-strong disabled:opacity-50",children:s(a?"admin.sources.running":"admin.sources.update")})]})}p.__docgenInfo={description:"",methods:[],displayName:"SourceRow",props:{source:{required:!0,tsType:{name:"SourceInfo"},description:""},busy:{required:!0,tsType:{name:"boolean"},description:""},onUpdate:{required:!0,tsType:{name:"signature",type:"function",raw:"(id: string) => void",signature:{arguments:[{type:{name:"string"},name:"id"}],return:{name:"void"}}},description:""}}};const v={component:p,title:"Admin/SourceRow",args:{onUpdate:()=>{}}},r={args:{source:{id:"deals",label:"עסקאות (nadlan.gov.il)",rows:2987,files:4,fetchedAt:"2026-08-29T15:00:00Z"},busy:!1}},n={args:{source:{id:"settlements",label:"יישובים (data.gov.il)",rows:1310,files:1,fetchedAt:"2026-08-29T15:00:00Z"},busy:!0}};var o,i,d;r.parameters={...r.parameters,docs:{...(o=r.parameters)==null?void 0:o.docs,source:{originalSource:`{
  args: {
    source: {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: 2987,
      files: 4,
      fetchedAt: '2026-08-29T15:00:00Z'
    },
    busy: false
  }
}`,...(d=(i=r.parameters)==null?void 0:i.docs)==null?void 0:d.source}}};var l,c,m;n.parameters={...n.parameters,docs:{...(l=n.parameters)==null?void 0:l.docs,source:{originalSource:`{
  args: {
    source: {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: 1310,
      files: 1,
      fetchedAt: '2026-08-29T15:00:00Z'
    },
    busy: true
  }
}`,...(m=(c=n.parameters)==null?void 0:c.docs)==null?void 0:m.source}}};const T=["Deals","Updating"];export{r as Deals,n as Updating,T as __namedExportsOrder,v as default};
