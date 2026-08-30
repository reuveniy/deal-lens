import{S as p}from"./SourceRow-B23THc8s.js";import"./jsx-runtime-Cf8x2fCZ.js";import"./index-yBjzXJbu.js";import"./useTranslation-DeerzL5l.js";import"./index-BlmOqGMO.js";import"./context-BI7m6vaQ.js";const y={component:p,title:"Admin/SourceRow",args:{onUpdate:()=>{}}},e={args:{source:{id:"deals",label:"עסקאות (nadlan.gov.il)",rows:2987,files:4,fetchedAt:"2026-08-29T15:00:00Z",updatable:!0},busy:!1}},a={args:{source:{id:"madlan",label:"דגימת מדלן (קובץ האתגר)",rows:530,files:1,fetchedAt:"2026-08-27T00:00:00Z",updatable:!1},busy:!1,quality:[{id:"duplicate_deal_id",label:"שורות עם deal_id כפול",count:10},{id:"exact_duplicate_rows",label:"שורות כפולות במדויק",count:6}]}},s={args:{source:{id:"settlements",label:"יישובים (data.gov.il)",rows:1310,files:1,fetchedAt:"2026-08-29T15:00:00Z",updatable:!0},busy:!0}};var t,r,n;e.parameters={...e.parameters,docs:{...(t=e.parameters)==null?void 0:t.docs,source:{originalSource:`{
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
}`,...(n=(r=e.parameters)==null?void 0:r.docs)==null?void 0:n.source}}};var l,o,d;a.parameters={...a.parameters,docs:{...(l=a.parameters)==null?void 0:l.docs,source:{originalSource:`{
  args: {
    source: {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: 530,
      files: 1,
      fetchedAt: '2026-08-27T00:00:00Z',
      updatable: false
    },
    busy: false,
    quality: [{
      id: 'duplicate_deal_id',
      label: 'שורות עם deal_id כפול',
      count: 10
    }, {
      id: 'exact_duplicate_rows',
      label: 'שורות כפולות במדויק',
      count: 6
    }]
  }
}`,...(d=(o=a.parameters)==null?void 0:o.docs)==null?void 0:d.source}}};var i,c,u;s.parameters={...s.parameters,docs:{...(i=s.parameters)==null?void 0:i.docs,source:{originalSource:`{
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
}`,...(u=(c=s.parameters)==null?void 0:c.docs)==null?void 0:u.source}}};const h=["Deals","MadlanWithQuality","Updating"];export{e as Deals,a as MadlanWithQuality,s as Updating,h as __namedExportsOrder,y as default};
