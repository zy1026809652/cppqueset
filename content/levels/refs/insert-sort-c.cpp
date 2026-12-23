#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a;
    a.reserve(n);
    bool first = true;
    for (int i = 1; i <= n; ++i) {
        int x;
        cin >> x;
        a.push_back(x);
        int j = i - 2;
        while (j >= 0 && a[j] > x) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = x;
        if (i % 2 == 1) {
            if (!first) cout << ' ';
            first = false;
            cout << a[i / 2];
        }
    }
    cout << '\n';
    return 0;
}
