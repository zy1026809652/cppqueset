#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long freeAt = 0, totalWait = 0, maxWait = 0;
    for (int i = 0; i < n; ++i) {
        long long a, t;
        cin >> a >> t;
        long long start = max(freeAt, a);
        long long wait = start - a;
        totalWait += wait;
        if (wait > maxWait) maxWait = wait;
        freeAt = start + t;
    }
    cout << freeAt << ' ' << totalWait << ' ' << maxWait << '\n';
    return 0;
}
