#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> f(max(4, n + 1), 0);
    f[1] = 1;
    f[2] = 2;
    f[3] = 4;
    for (int i = 4; i <= n; ++i) f[i] = f[i - 1] + f[i - 2] + f[i - 3];
    cout << f[n] << '\n';
    return 0;
}
