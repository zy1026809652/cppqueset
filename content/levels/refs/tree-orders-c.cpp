#include <bits/stdc++.h>
using namespace std;

int n, preArr[505], inArr[505], posIn[505];
bool first = true;

void solve(int pl, int pr, int il, int ir) {
    if (pl > pr) return;
    int root = preArr[pl];
    int mid = posIn[root];
    int leftSz = mid - il;
    solve(pl + 1, pl + leftSz, il, mid - 1);
    solve(pl + leftSz + 1, pr, mid + 1, ir);
    if (!first) cout << ' ';
    first = false;
    cout << root;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> preArr[i];
    for (int i = 0; i < n; ++i) {
        cin >> inArr[i];
        posIn[inArr[i]] = i;
    }
    solve(0, n - 1, 0, n - 1);
    cout << '\n';
    return 0;
}
