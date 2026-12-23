#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m;
    cin >> m;
    map<string, long long> mp;
    for (int i = 0; i < m; ++i) {
        string cmd;
        cin >> cmd;
        if (cmd == "ADD") {
            string name;
            long long delta;
            cin >> name >> delta;
            mp[name] += delta;
        } else if (cmd == "SET") {
            string name;
            long long val;
            cin >> name >> val;
            mp[name] = val;
        } else if (cmd == "QUERY") {
            string name;
            cin >> name;
            auto it = mp.find(name);
            cout << (it == mp.end() ? 0LL : it->second) << '\n';
        } else {
            if (mp.empty()) {
                cout << "NONE\n";
            } else {
                auto best = mp.begin();
                for (auto it = mp.begin(); it != mp.end(); ++it) {
                    if (it->second > best->second) best = it;
                }
                cout << best->first << ' ' << best->second << '\n';
            }
        }
    }
    return 0;
}
