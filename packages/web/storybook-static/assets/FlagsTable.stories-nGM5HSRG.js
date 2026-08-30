import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";import{u as g}from"./useTranslation-BTmyPc74.js";import"./index-yBjzXJbu.js";import"./index-BlmOqGMO.js";import"./i18nInstance-CHFDjdcJ.js";function m({flags:n,onUnflag:x}){const{t}=g();return n.length===0?e.jsx("div",{className:"py-3 text-[13px] text-faint",children:t("admin.scraper.empty")}):e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-[13px]",children:[e.jsx("thead",{children:e.jsxs("tr",{className:"border-b border-line-soft text-start text-[11px] font-medium text-faint",children:[e.jsx("th",{className:"px-2 py-2 text-start",children:t("admin.scraper.client")}),e.jsx("th",{className:"px-2 py-2 text-start",children:t("admin.scraper.reqPerHour")}),e.jsx("th",{className:"px-2 py-2 text-start",children:t("admin.scraper.pattern")}),e.jsx("th",{className:"px-2 py-2 text-start",children:t("admin.scraper.flaggedAt")}),e.jsx("th",{className:"px-2 py-2 text-start",children:t("admin.scraper.poisoned")}),e.jsx("th",{})]})}),e.jsx("tbody",{children:n.map(s=>e.jsxs("tr",{className:"border-b border-line-soft",children:[e.jsx("td",{className:"px-2 py-2 font-mono text-[12px]",dir:"ltr",children:s.clientId}),e.jsx("td",{className:"px-2 py-2",children:s.requestsLastHour.toLocaleString("he-IL")}),e.jsx("td",{className:"px-2 py-2",children:s.pattern}),e.jsx("td",{className:"px-2 py-2",children:new Intl.DateTimeFormat("he-IL",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}).format(new Date(s.flaggedAt))}),e.jsx("td",{className:"px-2 py-2",children:s.poisonedResponses.toLocaleString("he-IL")}),e.jsx("td",{className:"px-2 py-2",children:e.jsx("button",{type:"button",onClick:()=>x(s.clientId),className:"text-[13px] font-medium text-primary hover:text-primary-strong",children:t("admin.scraper.unflag")})})]},s.clientId))})]})})}m.__docgenInfo={description:"",methods:[],displayName:"FlagsTable",props:{flags:{required:!0,tsType:{name:"Array",elements:[{name:"ScraperFlag"}],raw:"ScraperFlag[]"},description:""},onUnflag:{required:!0,tsType:{name:"signature",type:"function",raw:"(clientId: string) => void",signature:{arguments:[{type:{name:"string"},name:"clientId"}],return:{name:"void"}}},description:""}}};const N={component:m,title:"Admin/FlagsTable",args:{onUnflag:()=>{}}},a={args:{flags:[{clientId:"ip:185.220.101.4 ua:7f3a2c1e",requestsLastHour:3214,pattern:"הליכה סדרתית",flaggedAt:"2026-08-29T13:00:00Z",poisonedResponses:2891},{clientId:"ip:45.133.9.11 ua:c21b99aa",requestsLastHour:1187,pattern:"נפח חריג",flaggedAt:"2026-08-29T09:00:00Z",poisonedResponses:1002}]}},r={args:{flags:[]}};var i,o,p;a.parameters={...a.parameters,docs:{...(i=a.parameters)==null?void 0:i.docs,source:{originalSource:`{
  args: {
    flags: [{
      clientId: 'ip:185.220.101.4 ua:7f3a2c1e',
      requestsLastHour: 3214,
      pattern: 'הליכה סדרתית',
      flaggedAt: '2026-08-29T13:00:00Z',
      poisonedResponses: 2891
    }, {
      clientId: 'ip:45.133.9.11 ua:c21b99aa',
      requestsLastHour: 1187,
      pattern: 'נפח חריג',
      flaggedAt: '2026-08-29T09:00:00Z',
      poisonedResponses: 1002
    }]
  }
}`,...(p=(o=a.parameters)==null?void 0:o.docs)==null?void 0:p.source}}};var d,l,c;r.parameters={...r.parameters,docs:{...(d=r.parameters)==null?void 0:d.docs,source:{originalSource:`{
  args: {
    flags: []
  }
}`,...(c=(l=r.parameters)==null?void 0:l.docs)==null?void 0:c.source}}};const b=["TwoFlags","Empty"];export{r as Empty,a as TwoFlags,b as __namedExportsOrder,N as default};
