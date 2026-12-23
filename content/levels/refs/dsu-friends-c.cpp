#include <bits/stdc++.h>
using namespace std;

const int MAXN = 100005;
int fa[MAXN], sz[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) {
        fa[i] = i;
        sz[i] = 1;
    }
    int best = 1;
    for (int i = 0; i < m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) {
            if (sz[ra] < sz[rb]) swap(ra, rb);
            fa[rb] = ra;
            sz[ra] += sz[rb];
            if (sz[ra] > best) best = sz[ra];
        }
    }
    cout << best << '\n';
    return 0;
}
