#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int k, m;
    cin >> k >> m;
    vector<vector<int>> buckets(k + 1);
    for (int i = 0; i < m; ++i) {
        int op, id;
        cin >> op >> id;
        if (op == 1) {
            int x;
            cin >> x;
            buckets[id].push_back(x);
        } else if (op == 2) {
            if (!buckets[id].empty()) buckets[id].pop_back();
        } else {
            int idx;
            cin >> idx;
            if (idx >= 1 && idx <= (int)buckets[id].size()) {
                cout << buckets[id][idx - 1] << '\n';
            } else {
                cout << "NONE\n";
            }
        }
    }
    return 0;
}
