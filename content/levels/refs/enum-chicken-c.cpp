#include <bits/stdc++.h>
using namespace std;

int main() {
    int N, a, b, c;
    cin >> N >> a >> b >> c;
    int cnt = 0, mn = 1e9, mx = -1;
    for (int z = 0; z * c <= N; ++z) {
        int rem1 = N - z * c;
        for (int y = 0; y * b <= rem1; ++y) {
            int rem2 = rem1 - y * b;
            if (rem2 % a == 0) {
                int x = rem2 / a;
                int tot = x + y + z;
                cnt++;
                if (tot < mn) mn = tot;
                if (tot > mx) mx = tot;
            }
        }
    }
    if (cnt == 0) cout << "0 -1 -1\n";
    else cout << cnt << ' ' << mn << ' ' << mx << '\n';
    return 0;
}
