#include <bits/stdc++.h>
using namespace std;

struct Student {
    int id;
    int score;
};

bool cmp(const Student& a, const Student& b) {
    if (a.score != b.score) return a.score > b.score;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Student> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].score;
    sort(a.begin(), a.end(), cmp);
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i].id;
    }
    cout << '\n';
    return 0;
}
