#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long cur = 0;
    for (int i = 0; i < n; ++i) {
        long long t;
        cin >> t;
        if (i > 0) cout << ' ';
        cout << cur;
        cur += t;
    }
    cout << '\n';
    return 0;
}
