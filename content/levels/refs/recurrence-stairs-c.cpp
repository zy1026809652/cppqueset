#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<char> bad(n + 1, 0);
    for (int i = 0; i < k; ++i) {
        int x;
        cin >> x;
        bad[x] = 1;
    }
    vector<long long> f(n + 1, 0);
    f[0] = 1;
    for (int i = 1; i <= n; ++i) {
        if (bad[i]) {
            f[i] = 0;
        } else {
            f[i] = f[i - 1];
            if (i >= 2) f[i] = (f[i] + f[i - 2]) % MOD;
        }
    }
    cout << f[n] << '\n';
    return 0;
}
