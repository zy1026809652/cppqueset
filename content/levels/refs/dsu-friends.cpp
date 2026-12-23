#include <bits/stdc++.h>
using namespace std;

const int MAXN = 10005;
int fa[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) fa[i] = i;
    for (int i = 0; i < m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) fa[ra] = rb;
    }
    int k;
    cin >> k;
    while (k--) {
        int a, b;
        cin >> a >> b;
        cout << (findRoot(a) == findRoot(b) ? "YES" : "NO") << '\n';
    }
    return 0;
}
