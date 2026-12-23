#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; ++i) cin >> v[i];
    int m;
    cin >> m;
    for (int i = 0; i < m; ++i) {
        int op, pos;
        cin >> op >> pos;
        if (op == 1) {
            int val;
            cin >> val;
            v.insert(v.begin() + (pos - 1), val);
        } else if (op == 2) {
            v.erase(v.begin() + (pos - 1));
        } else {
            int x = v[pos - 1];
            v.erase(v.begin() + (pos - 1));
            v.insert(v.begin(), x);
        }
    }
    if (v.empty()) {
        cout << "EMPTY\n";
    } else {
        for (size_t i = 0; i < v.size(); ++i) {
            if (i) cout << ' ';
            cout << v[i];
        }
        cout << '\n';
    }
    return 0;
}
