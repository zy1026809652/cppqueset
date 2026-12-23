#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    int best, pos = 1;
    cin >> best;
    for (int i = 2; i <= n; ++i) {
        int x;
        cin >> x;
        if (x > best) {
            best = x;
            pos = i;
        }
    }
    cout << best << ' ' << pos << '\n';
    return 0;
}
