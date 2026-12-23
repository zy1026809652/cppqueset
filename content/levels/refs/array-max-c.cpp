#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    sort(a.begin(), a.end());
    a.erase(unique(a.begin(), a.end()), a.end());
    if (a.size() < 2) {
        cout << "NONE\n";
    } else {
        cout << a[a.size() - 2] << ' ' << a[1] << '\n';
    }
    return 0;
}
