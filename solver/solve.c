// Klondike ("thoughtful") solver: checks which numbered deals can be won, and grades them.
// Deal numbering, PRNG and pile order match deal() in the game page.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef uint32_t u32; typedef uint64_t u64; typedef uint8_t u8;
typedef struct { u8 type,a,b,n,flip,tw,card; int score; } Mv;

static u8 tab[7][24], n[7], dn[7], f[4], tal[25], tn, tw; static int draw3;
static Mv path[4096]; static int np;
static u64 Z[52*53], ZF[56], ZT[25], gen_key;
static u64 *vis; static u32 vmask;
static long nodes, limit_; static int aborted;

static u32 rs; static u32 mul(void){ u32 t; rs+=0x6D2B79F5u; t=(rs^(rs>>15))*(1u|rs); t=(t+((t^(t>>7))*(61u|t)))^t; return t^(t>>14); }
static u32 xs=2463534242u; static u32 xr(void){ xs^=xs<<13; xs^=xs>>17; xs^=xs<<5; return xs; }

static void deal(u32 num){
  u8 d[52]; for(int i=0;i<52;i++) d[i]=i;
  rs=num*0x9E3779B1u;
  for(int i=51;i>0;i--){ int j=mul()%(u32)(i+1); u8 t=d[i]; d[i]=d[j]; d[j]=t; }
  int k=52; memset(n,0,7); memset(f,0,4);
  for(int r=0;r<7;r++) for(int c=r;c<7;c++) tab[c][n[c]++]=d[--k];
  for(int c=0;c<7;c++) dn[c]=c;
  tn=24; tw=0; for(int i=0;i<24;i++) tal[i]=d[--k];
}
#define RK(c) ((c)%13)
#define SU(c) ((c)/13)
#define RED(c) (SU(c)&1)
static inline int fits(int c,int col){ if(!n[col]) return RK(c)==12; int t=tab[col][n[col]-1]; return RK(t)==RK(c)+1 && RED(t)!=RED(c); }
static inline int up(int c){ return f[SU(c)]==RK(c); }
static inline int safe(int c){ int r=RK(c); if(r<2) return 1; int o=!RED(c); return f[o]>=r && f[o+2]>=r; }

static void apply(Mv*m){
  m->flip=0; m->tw=tw;
  switch(m->type){
    case 0: m->card=tab[m->a][--n[m->a]]; f[m->b]++; break;
    case 1: { int k=m->n; u8*s=tab[m->a]+n[m->a]-k; memcpy(tab[m->b]+n[m->b],s,k); n[m->b]+=k; n[m->a]-=k; break; }
    case 2: case 3: m->card=tal[m->a]; memmove(tal+m->a,tal+m->a+1,tn-m->a-1); tn--; tw=m->a;
      if(m->type==2) f[m->b]++; else tab[m->b][n[m->b]++]=m->card; break;
    case 4: f[m->a]--; tab[m->b][n[m->b]++]=m->a*13+f[m->a]; break;
  }
  if(m->type<2){ int c=m->a; if(n[c] && n[c]==dn[c]){ dn[c]--; m->flip=1; } }
  path[np++]=*m;
}
static void undo(void){
  Mv*m=&path[--np];
  if(m->flip) dn[m->a]++;
  switch(m->type){
    case 0: tab[m->a][n[m->a]++]=m->card; f[m->b]--; break;
    case 1: { int k=m->n; n[m->b]-=k; memcpy(tab[m->a]+n[m->a],tab[m->b]+n[m->b],k); n[m->a]+=k; break; }
    case 2: case 3: if(m->type==2) f[m->b]--; else n[m->b]--;
      memmove(tal+m->a+1,tal+m->a,tn-m->a); tal[m->a]=m->card; tn++; tw=m->tw; break;
    case 4: n[m->b]--; f[m->a]++; break;
  }
}
static int reach(u8*o){
  int k=0; if(!draw3){ for(int i=0;i<tn;i++) o[k++]=(tw+i)%tn; return k; }
  u8 s[25]={0}; if(tw>0){ o[k++]=tw-1; s[tw-1]=1; }
  for(int p=0;p<2;p++) for(int t=p?0:tw;t<tn;){ t=t+3<tn?t+3:tn; if(!s[t-1]){ s[t-1]=1; o[k++]=t-1; } }
  return k;
}
static u64 hash(void){
  u64 h=gen_key; for(int c=0;c<7;c++) for(int i=dn[c];i<n[c];i++) h+=Z[tab[c][i]*53+(i?tab[c][i-1]:52)];
  for(int s=0;s<4;s++) h+=ZF[s*14+f[s]];
  if(draw3 && tw%3 && tw!=tn) h+=ZT[tw];
  return h?h:1;
}
static int seen(u64 h){ u32 i=(u32)(h>>20)&vmask; for(int k=0;k<64;k++){ if(vis[i]==h) return 1; if(!vis[i]){ vis[i]=h; return 0; } i=(i+1)&vmask; } vis[i]=h; return 0; }

static int noise;
static int gen(Mv*L){
  int m=0; u8 R[24]; int nr=reach(R); int empty=-1; for(int c=0;c<7;c++) if(!n[c]){ empty=c; break; }
  #define ADD(T,A,B,N,S) { L[m].type=T;L[m].a=A;L[m].b=B;L[m].n=N;L[m].score=(S)*8+(noise?(int)(xr()%(u32)(noise*8)):0); m++; }
  int kingwait=0; for(int i=0;i<tn;i++) if(RK(tal[i])==12) kingwait=1;
  for(int c=0;c<7;c++) if(n[c]&&dn[c]&&RK(tab[c][dn[c]])==12) kingwait=1;
  for(int c=0;c<7;c++) if(n[c]){
    int t=tab[c][n[c]-1], last=n[c]-1==dn[c];
    if(up(t)) ADD(0,c,SU(t),1, last&&dn[c]?90:last?55:50);
    int b=dn[c], base=tab[c][b], k=n[c]-b;
    for(int d=0;d<7;d++) if(d!=c){
      if(n[d]){
        if(fits(base,d)) ADD(1,c,d,k, dn[c]?80-dn[c]:(kingwait?45:8));
      } else if(d==empty && RK(base)==12 && b>0) ADD(1,c,d,k,70);
      if(n[d]) for(int i=b+1;i<n[c];i++){ int x=tab[c][i]; if(fits(x,d) && up(tab[c][i-1])) ADD(1,c,d,n[c]-i,48); }
    }
  }
  for(int q=0;q<nr;q++){
    int x=tal[R[q]];
    if(up(x)) ADD(2,R[q],SU(x),1,62-(draw3?q:0));
    for(int d=0;d<7;d++) if((n[d]||d==empty)&&fits(x,d)){
      int help=0; int r=RK(x); if(r) for(int c=0;c<7;c++) if(c!=d&&n[c]&&dn[c]){ int b=tab[c][dn[c]]; if(RK(b)==r-1&&RED(b)!=RED(x)) help=1; }
      ADD(3,R[q],d,1,(r==12?36:30)+(help?25:0)-(draw3?q/2:0));
    }
  }
  for(int s=0;s<4;s++) if(f[s]>2){
    int x=s*13+f[s]-1, r=f[s]-1, use=0;
    for(int c=0;c<7&&!use;c++) if(n[c]){ int b=tab[c][dn[c]]; if(dn[c]&&RK(b)==r-1&&RED(b)!=RED(x)) use=1; }
    for(int i=0;i<tn&&!use;i++) if(RK(tal[i])==r-1&&RED(tal[i])!=RED(x)) use=1;
    if(use) for(int d=0;d<7;d++) if(n[d]&&fits(x,d)) ADD(4,s,d,1,2);
  }
  for(int i=1;i<m;i++){ Mv t=L[i]; int j=i; while(j&&L[j-1].score<t.score){ L[j]=L[j-1]; j--; } L[j]=t; }
  return m;
}
static void autos(void){
  for(int go=1;go;){ go=0;
    for(int c=0;c<7;c++) if(n[c]){ int t=tab[c][n[c]-1]; if(up(t)&&safe(t)){ Mv m={0,c,SU(t),1}; apply(&m); go=1; } }
    if(!draw3) for(int i=0;i<tn;i++) if(up(tal[i])&&safe(tal[i])){ Mv m={2,i,SU(tal[i]),1}; apply(&m); go=1; break; }
  }
}
static int dfs(int d){
  int mark=np; autos();
  if(f[0]+f[1]+f[2]+f[3]==52) return 1;
  if(!draw3){ int s=0; for(int c=0;c<7;c++) s+=dn[c]; if(!s) return 1; }
  if(++nodes>limit_||d>400){ if(nodes>limit_) aborted=1; while(np>mark) undo(); return 0; }
  if(seen(hash())){ while(np>mark) undo(); return 0; }
  Mv L[160]; int m=gen(L);
  for(int i=0;i<m;i++){ apply(&L[i]); if(dfs(d+1)) return 1; undo(); if(aborted) break; }
  while(np>mark) undo(); return 0;
}
static u64 r64(void){ return ((u64)xr()<<32)^((u64)xr()<<11)^xr(); }
// 1 won, 0 no win found, -1 search exhausted
static long total;
static int solve(long budget){
  static const long lim[]={1500,1500,1500,3000,3000,6000,12000,24000,50000,100000,200000,400000,800000,1600000};
  total=0;
  for(int t=0;t<14&&total<budget;t++){
    gen_key=r64(); noise=t?12+t*3:0; limit_=lim[t]; if(limit_>budget-total) limit_=budget-total; nodes=0; aborted=0; np=0;
    int ok=dfs(0); total+=nodes; if(ok) return 1; if(!aborted) return -1;
  }
  return 0;
}
// A plain player who sees only face-up cards: how often does it win?
static int playout(void){
  int stale=0, passes=0;
  for(int step=0;step<1500;step++){
    if(f[0]+f[1]+f[2]+f[3]==52) return 1;
    int s=0; for(int c=0;c<7;c++) s+=dn[c]; if(!s&&!draw3) return 1;
    int did=0;
    for(int c=0;c<7&&!did;c++) if(n[c]){ int t=tab[c][n[c]-1]; if(up(t)&&(safe(t)||(dn[c]==n[c]-1&&dn[c]))){ Mv m={0,c,SU(t),1}; apply(&m); did=1; } }
    if(!did&&tw&&up(tal[tw-1])&&(safe(tal[tw-1])||xr()%2)){ Mv m={2,tw-1,SU(tal[tw-1]),1}; apply(&m); did=1; }
    if(!did){ int best=-1,bs=-1,bd=0; for(int c=0;c<7;c++) if(n[c]&&dn[c]){ int b=tab[c][dn[c]]; for(int d=0;d<7;d++) if(d!=c&&fits(b,d)){ int sc=dn[c]*4+(int)(xr()%8); if(sc>bs){ bs=sc; best=c; bd=d; } } }
      if(best>=0){ Mv m={1,best,bd,n[best]-dn[best]}; apply(&m); did=1; } }
    if(!did&&tw){ int x=tal[tw-1]; int pick=-1; for(int d=0;d<7;d++) if(fits(x,d)&&(pick<0||xr()%2)) pick=d; if(pick>=0&&xr()%100<85){ Mv m={3,tw-1,pick,1}; apply(&m); did=1; } }
    if(!did&&(stale>0||xr()%100<12)){ for(int c=0;c<7&&!did;c++) if(n[c]){ int t=tab[c][n[c]-1]; if(up(t)){ Mv m={0,c,SU(t),1}; apply(&m); did=1; } }
      for(int c=0;c<7&&!did;c++) for(int i=dn[c]+1;i<n[c]&&!did;i++) if(up(tab[c][i-1])) for(int d=0;d<7&&!did;d++) if(d!=c&&n[d]&&fits(tab[c][i],d)){ Mv m={1,c,d,n[c]-i}; apply(&m); did=1; }
      if(!did) for(int c=0;c<7&&!did;c++) if(n[c]&&!dn[c]&&RK(tab[c][0])!=12) for(int d=0;d<7&&!did;d++) if(d!=c&&n[d]&&fits(tab[c][0],d)){ Mv m={1,c,d,n[c]}; apply(&m); did=1; } }
    if(np>3000) np=0;
    if(did){ stale=0; continue; }
    if(!tn) return 0;
    if(tw>=tn){ tw=0; if(++stale>2) return 0; if(++passes>40) return 0; }
    tw=tw+(draw3?3:1); if(tw>tn) tw=tn;
  }
  return 0;
}
int main(int argc,char**argv){
  int from=atoi(argv[1]), to=atoi(argv[2]); draw3=atoi(argv[3])==3; long budget=atol(argv[4]); int plays=atoi(argv[5]);
  vmask=(1u<<23)-1; vis=calloc(vmask+1,8);
  for(int i=0;i<52*53;i++) Z[i]=r64(); for(int i=0;i<56;i++) ZF[i]=r64(); for(int i=0;i<25;i++) ZT[i]=r64();
  long used=0;
  for(int d=from;d<=to;d++){
    if(used>4000000){ memset(vis,0,(size_t)(vmask+1)*8); used=0; }
    deal(d); int r=solve(budget); used+=total; int len=np; int w=0;
    if(r==1) for(int p=0;p<plays;p++){ deal(d); np=0; w+=playout(); }
    printf("%d %d %ld %d %d\n",d,r,total,len,w);
  }
  return 0;
}
