#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long f1 = 0, f2 = 0;
    int c1 = 0;
    long long maxWait = 0;
    for (int i = 0; i < n; ++i) {
        long long a, t;
        cin >> a >> t;
        if (f1 <= f2) {
            long long start = max(f1, a);
            maxWait = max(maxWait, start - a);
            f1 = start + t;
            c1++;
        } else {
            long long start = max(f2, a);
            maxWait = max(maxWait, start - a);
            f2 = start + t;
        }
    }
    cout << max(f1, f2) << ' ' << c1 << ' ' << maxWait << '\n';
    return 0;
}
