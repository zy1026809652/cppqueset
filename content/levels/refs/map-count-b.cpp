#include <bits/stdc++.h>
using namespace std;

bool cmp(const pair<string, int>& a, const pair<string, int>& b) {
    if (a.second != b.second) return a.second > b.second;
    return a.first < b.first;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    map<string, int> cnt;
    for (int i = 0; i < n; ++i) {
        string w;
        cin >> w;
        ++cnt[w];
    }
    vector<pair<string, int>> items(cnt.begin(), cnt.end());
    sort(items.begin(), items.end(), cmp);
    int lim = min(k, (int)items.size());
    for (int i = 0; i < lim; ++i) {
        cout << items[i].first << ' ' << items[i].second << '\n';
    }
    return 0;
}
