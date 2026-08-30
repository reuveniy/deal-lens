import{j as e}from"./jsx-runtime-Cf8x2fCZ.js";import"./index-yBjzXJbu.js";function x({label:f,value:v,note:n,tone:s="default"}){const b=s==="good"?"text-primary-strong":s==="danger"?"text-danger":"text-ink";return e.jsxs("div",{className:"rounded-xl border border-line bg-surface px-4 py-3.5",children:[e.jsx("div",{className:"text-xs text-muted",children:f}),e.jsx("div",{className:`mt-0.5 font-display text-2xl font-bold ${b}`,children:v}),n?e.jsx("div",{className:"mt-0.5 text-[11px] text-faint",children:n}):null]})}x.__docgenInfo={description:"",methods:[],displayName:"StatTile",props:{label:{required:!0,tsType:{name:"string"},description:""},value:{required:!0,tsType:{name:"string"},description:""},note:{required:!1,tsType:{name:"string"},description:""},tone:{required:!1,tsType:{name:"union",raw:"'default' | 'good' | 'danger'",elements:[{name:"literal",value:"'default'"},{name:"literal",value:"'good'"},{name:"literal",value:"'danger'"}]},description:"",defaultValue:{value:"'default'",computed:!1}}}};const N={component:x,title:"Admin/StatTile"},a={args:{label:"עסקאות בזיכרון",value:"2,987"}},r={args:{label:"עלות LLM היום",value:"$11.20",note:"86% מהתקציב היומי",tone:"good"}},t={args:{label:"לקוחות מסומנים",value:"2",tone:"danger"}};var o,l,d;a.parameters={...a.parameters,docs:{...(o=a.parameters)==null?void 0:o.docs,source:{originalSource:`{
  args: {
    label: 'עסקאות בזיכרון',
    value: '2,987'
  }
}`,...(d=(l=a.parameters)==null?void 0:l.docs)==null?void 0:d.source}}};var i,u,c;r.parameters={...r.parameters,docs:{...(i=r.parameters)==null?void 0:i.docs,source:{originalSource:`{
  args: {
    label: 'עלות LLM היום',
    value: '$11.20',
    note: '86% מהתקציב היומי',
    tone: 'good'
  }
}`,...(c=(u=r.parameters)==null?void 0:u.docs)==null?void 0:c.source}}};var m,p,g;t.parameters={...t.parameters,docs:{...(m=t.parameters)==null?void 0:m.docs,source:{originalSource:`{
  args: {
    label: 'לקוחות מסומנים',
    value: '2',
    tone: 'danger'
  }
}`,...(g=(p=t.parameters)==null?void 0:p.docs)==null?void 0:g.source}}};const T=["Default","WithNote","Danger"];export{t as Danger,a as Default,r as WithNote,T as __namedExportsOrder,N as default};
