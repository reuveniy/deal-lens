import{f as t}from"./fixtures-DShV04As.js";import{F as v}from"./FairDealCard-DjMxCP-7.js";import"./jsx-runtime-Cf8x2fCZ.js";import"./index-yBjzXJbu.js";import"./useTranslation-DeerzL5l.js";import"./index-BlmOqGMO.js";import"./context-BI7m6vaQ.js";const k={component:v,title:"Buy/FairDealCard"},r={args:{result:t}},e={args:{result:{...t,verdict:"fair",deltaPct:1.2,askingPpsqm:48200}}},a={args:{result:{...t,verdict:"well_below",deltaPct:-18,askingPpsqm:39e3}}},s={args:{result:{...t,verdict:"not_enough_data",comps:2,compMedianPpsqm:null,deltaPct:null}}};var o,n,c;r.parameters={...r.parameters,docs:{...(o=r.parameters)==null?void 0:o.docs,source:{originalSource:`{
  args: {
    result: fairDeal
  }
}`,...(c=(n=r.parameters)==null?void 0:n.docs)==null?void 0:c.source}}};var l,i,m;e.parameters={...e.parameters,docs:{...(l=e.parameters)==null?void 0:l.docs,source:{originalSource:`{
  args: {
    result: {
      ...fairDeal,
      verdict: 'fair',
      deltaPct: 1.2,
      askingPpsqm: 48200
    }
  }
}`,...(m=(i=e.parameters)==null?void 0:i.docs)==null?void 0:m.source}}};var p,d,u;a.parameters={...a.parameters,docs:{...(p=a.parameters)==null?void 0:p.docs,source:{originalSource:`{
  args: {
    result: {
      ...fairDeal,
      verdict: 'well_below',
      deltaPct: -18,
      askingPpsqm: 39000
    }
  }
}`,...(u=(d=a.parameters)==null?void 0:d.docs)==null?void 0:u.source}}};var g,P,f;s.parameters={...s.parameters,docs:{...(g=s.parameters)==null?void 0:g.docs,source:{originalSource:`{
  args: {
    result: {
      ...fairDeal,
      verdict: 'not_enough_data',
      comps: 2,
      compMedianPpsqm: null,
      deltaPct: null
    }
  }
}`,...(f=(P=s.parameters)==null?void 0:P.docs)==null?void 0:f.source}}};const S=["Above","Fair","WellBelow","NotEnough"];export{r as Above,e as Fair,s as NotEnough,a as WellBelow,S as __namedExportsOrder,k as default};
